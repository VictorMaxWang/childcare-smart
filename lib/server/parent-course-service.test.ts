import assert from "node:assert/strict";
import test from "node:test";
import { CARE_COURSES } from "@/lib/courses/catalog";
import { COURSE_MODULE_KEYS } from "@/lib/courses/types";
import { courseAgeMonths, courseInputFingerprint, createCourseRecommendationJob, getCourseRecommendationJob, getParentCourses, isSupportedRecommendationModule, listCourseLearning, parentCourseScope, recommendationFailureStatus, resolveCatalogCourse, runCourseRecommendationJob, saveCourseLearning, videoMetadataIsFresh } from "./parent-course-service";
import type { Pool } from "mysql2/promise";
import { encodeDatabaseJson } from "@/lib/db/server";

type GlobalWithDbPool = typeof globalThis & {
  __smartChildcareDbPool?: Pool;
};
import { MaasProviderError } from "@/lib/providers/maas/maas-provider";
import { ApiRouteError } from "./api-errors";
import { getSessionScope } from "./session-scope";
import { emptyInstitutionSnapshot } from "@/lib/persistence/bootstrap";
import type { ApiExtendedSnapshot } from "@/lib/api/types";
import type { SessionUser } from "@/lib/auth/accounts";

test("course age uses complete business months and rejects malformed dates", () => {
  assert.equal(courseAgeMonths("2025-10-31", new Date("2026-10-30T12:00:00Z")), 11);
  assert.equal(courseAgeMonths("2025-10-31", new Date("2026-10-31T12:00:00Z")), 12);
  assert.equal(courseAgeMonths("not-a-date"), null);
});
test("course age covers course month boundaries without clamping older children into infant courses", () => {
  for (const months of [0, 5, 6, 11, 12, 18, 23, 24, 35, 36, 37, 216]) {
    const birth = new Date(Date.UTC(2026, 10 - months, 2)).toISOString().slice(0, 10);
    assert.equal(courseAgeMonths(birth, new Date("2026-11-01T16:00:00Z")), months);
  }
  assert.equal(courseAgeMonths("2024-02-29", new Date("2025-03-01T00:00:00Z")), 12);
});

test("course age follows the Taipei business date and rejects future or normalized-invalid dates", () => {
  assert.equal(courseAgeMonths("2025-11-01", new Date("2026-10-31T16:00:00Z")), 12);
  assert.equal(courseAgeMonths("2025-11-01", new Date("2026-10-31T15:59:59Z")), 11);
  for (const birthDate of ["2026-11-02", "2025-02-30", "2025-02-29", "2025-1-01", "2025-01-01T00:00:00Z", ""]) {
    assert.equal(courseAgeMonths(birthDate, new Date("2026-11-01T00:00:00Z")), null, `${birthDate} must not become an eligible age`);
  }
  assert.equal(courseAgeMonths("2025-01-01", new Date("invalid")), null);
});
test("MySQL JSON key order cannot change idempotence or cache identity", () => {
  assert.equal(courseInputFingerprint({ requestId: "one", note: "观察", payload: { first: 1, second: 2 } }), courseInputFingerprint({ payload: { second: 2, first: 1 }, note: "观察", requestId: "one" }));
  assert.notEqual(courseInputFingerprint({ child: "one" }), courseInputFingerprint({ child: "two" }));
  assert.notEqual(courseInputFingerprint(["one", "two"]), courseInputFingerprint(["two", "one"]));
});
test("course reads and learning writes reject another parent's child before touching course storage", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = ["own-child", "other-child"].map(id => ({ id, name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: id === "own-child" ? "parent-a" : "parent-b" }));
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });
  await assert.rejects(getParentCourses(scope, "other-child"), error => Boolean(error && typeof error === "object" && "status" in error && error.status === 404));
  await assert.rejects(saveCourseLearning(scope, "nutrition-signals", { childId: "other-child", requestId: "one", type: "opened" }), error => Boolean(error && typeof error === "object" && "status" in error && error.status === 404));
});
test("invalid child birthdays reject course writes and paid recommendation creation before database access", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2099-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });
  const invalid = (error: unknown) => error instanceof ApiRouteError && error.status === 400 && error.code === "invalid_request";
  await assert.rejects(saveCourseLearning(scope, "nutrition-signals", { childId: "own-child", requestId: "one", type: "opened" }), invalid);
  await assert.rejects(createCourseRecommendationJob(scope, { childId: "own-child", requestId: "one", budgetMinutes: 10, module: "all" }), invalid);
});
test("video freshness requires real positive duration, verified source and a current timestamp", () => {
  const baseCourse = CARE_COURSES.find((item) => item.recommendable && item.video);
  assert.ok(baseCourse && baseCourse.video);
  const course = structuredClone(baseCourse);
  const baseVideo = course.video!;
  const stamp = Date.parse(baseVideo.verifiedAt!);
  assert.equal(videoMetadataIsFresh(course, stamp + 1000), true);
  assert.equal(videoMetadataIsFresh(course, stamp + 24 * 3600 * 1000), false);
  assert.equal(videoMetadataIsFresh(course, stamp - 1), false);
  assert.equal(videoMetadataIsFresh({ ...course, video: { ...baseVideo, durationSeconds: null } }, stamp), false);
  assert.equal(videoMetadataIsFresh({ ...course, video: { ...baseVideo, verificationStatus: "pending" } }, stamp), false);
  assert.equal(videoMetadataIsFresh({ ...course, video: { ...baseVideo, url: "https://evil.test" } }, stamp), false);
  assert.equal(videoMetadataIsFresh({ ...course, recommendable: false }, stamp + 1000), false);

  const textOnlyCourse = CARE_COURSES.find((item) => !item.recommendable);
  assert.ok(textOnlyCourse);
  assert.equal(videoMetadataIsFresh(textOnlyCourse, stamp + 1000), false);
});

test("resolveCatalogCourse isolates non-recommendable courses and stale v1 overrides", () => {
  const textOnly = CARE_COURSES.find((item) => !item.recommendable);
  const recommendable = CARE_COURSES.find((item) => item.recommendable && item.video);
  assert.ok(textOnly && recommendable && recommendable.video);

  const forgedNonRecommendable = resolveCatalogCourse(textOnly, {
    ...textOnly,
    recommendable: true,
    video: { ...recommendable.video },
  });
  assert.equal(forgedNonRecommendable.video, undefined);
  assert.equal("video" in forgedNonRecommendable, false);

  const staleV1Override = resolveCatalogCourse(recommendable, {
    ...recommendable,
    version: "1",
    video: { ...recommendable.video, title: "旧版本标题" },
  });
  assert.equal(staleV1Override.video?.title, recommendable.video.title);

  const validOverride = resolveCatalogCourse(recommendable, {
    ...recommendable,
    video: { ...recommendable.video, title: "核验后标题", url: recommendable.video.url },
  });
  assert.equal(validOverride.video?.title, "核验后标题");
  assert.equal(validOverride.video?.url, recommendable.video.url);
});

test("resolveCatalogCourse rejects same-version DB overrides that swap or alter video.url", () => {
  const nutritionSignals = CARE_COURSES.find((item) => item.id === "nutrition-signals");
  assert.ok(nutritionSignals && nutritionSignals.recommendable && nutritionSignals.video);

  const swappedRefVideo = resolveCatalogCourse(nutritionSignals, {
    ...nutritionSignals,
    video: {
      ...nutritionSignals.video,
      title: "被替换的参考视频",
      url: "https://www.bilibili.com/video/BV1oL411x7En/",
    },
  });
  assert.equal(swappedRefVideo.video?.url, nutritionSignals.video.url);
  assert.equal(swappedRefVideo.video?.title, nutritionSignals.video.title);

  const droppedPartQuery = resolveCatalogCourse(nutritionSignals, {
    ...nutritionSignals,
    video: {
      ...nutritionSignals.video,
      title: "丢失分P参数",
      url: "https://www.bilibili.com/video/BV13X4y1u7VE",
    },
  });
  assert.equal(droppedPartQuery.video?.url, nutritionSignals.video.url);
  assert.equal(droppedPartQuery.video?.title, nutritionSignals.video.title);
});

test("seven-domain module validation accepts all 7 keys and rejects invalid modules", async () => {
  assert.equal(isSupportedRecommendationModule("all"), true);
  for (const mod of COURSE_MODULE_KEYS) {
    assert.equal(isSupportedRecommendationModule(mod), true);
  }
  assert.equal(isSupportedRecommendationModule("unknown-domain"), false);

  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });

  const prevProvider = process.env.AI_PROVIDER;
  const prevKey = process.env.AI_API_KEY;
  const prevUnavailable = process.env.AI_SERVICE_UNAVAILABLE;
  process.env.AI_PROVIDER = "maas";
  process.env.AI_API_KEY = "unit-test-only";
  process.env.AI_SERVICE_UNAVAILABLE = "0";
  try {
    await assert.rejects(
      createCourseRecommendationJob(scope, { childId: "own-child", requestId: "req-bad-mod", budgetMinutes: 10, module: "invalid-mod" }),
      (error: unknown) => error instanceof ApiRouteError && error.status === 400 && error.message === "课程模块无效。",
    );
  } finally {
    if (prevProvider === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = prevKey;
    if (prevUnavailable === undefined) delete process.env.AI_SERVICE_UNAVAILABLE; else process.env.AI_SERVICE_UNAVAILABLE = prevUnavailable;
  }
});

test("parentCourseScope rejects non-parent roles with 七元课程 error message", async () => {
  const prevAllow = process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;
  process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER = "1";
  try {
    const req = new Request("http://localhost/api/parent/courses", {
      headers: { "x-demo-account-id": "u-teacher" },
    });
    await assert.rejects(
      parentCourseScope(req),
      (error: unknown) =>
        error instanceof ApiRouteError &&
        error.status === 403 &&
        error.message.includes("七元课程") &&
        !error.message.includes("三元课程"),
    );
  } finally {
    if (prevAllow === undefined) delete process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;
    else process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER = prevAllow;
  }
});
test("a dispatched timeout or network interruption remains unknown and cannot imply a free retry", () => {
  assert.equal(recommendationFailureStatus(new MaasProviderError("deadline", "request-timeout"), false), "failed");
  assert.equal(recommendationFailureStatus(new MaasProviderError("deadline", "request-timeout"), true), "unknown");
  assert.equal(recommendationFailureStatus(new MaasProviderError("network", "provider-response"), true), "unknown");
  assert.equal(recommendationFailureStatus(new Error("database commit disconnected"), true), "unknown");
  assert.equal(recommendationFailureStatus(new MaasProviderError("auth", "authentication", 401), true), "failed");
  assert.equal(recommendationFailureStatus(new MaasProviderError("invalid JSON", "provider-response", 200), true), "failed");
  assert.equal(recommendationFailureStatus(new ApiRouteError("provider_unavailable", "known invalid goals"), true), "failed");
});

async function withMockedDbAndMaas(
  seed: {
    events?: Array<{ event_id: string; event_sequence: number; institution_id: string; user_id: string; child_id: string; request_id: string; course_id: string; course_version: string; event_type: string; event_json: unknown; created_at: Date }>;
    jobs?: Array<{ job_id: string; institution_id: string; user_id: string; child_id: string; request_id: string; cache_key: string; status: string; input_json: unknown; result_json: unknown; error_text: string | null; created_at: Date; updated_at: Date; expires_at: Date }>;
    semanticCache?: Array<{ cache_key: string; model_identity: string; dimensions: number; vectors_json: unknown; expires_at: Date }>;
    users?: Array<{ id: string; institution_id: string }>;
  },
  fn: (state: {
    events: NonNullable<typeof seed.events>;
    jobs: NonNullable<typeof seed.jobs>;
    semanticCache: NonNullable<typeof seed.semanticCache>;
    fetchLog: string[];
  }) => Promise<void>,
) {
  const state = {
    events: [...(seed.events ?? [])],
    jobs: [...(seed.jobs ?? [])],
    semanticCache: [...(seed.semanticCache ?? [])],
    users: [...(seed.users ?? [])],
    catalog: CARE_COURSES.map((c) => ({
      course_id: c.id,
      catalog_version: "care-seven-domains-20261206-v1",
      course_json: encodeDatabaseJson(c.video ? { ...c, video: { ...c.video, verifiedAt: new Date().toISOString() } } : c),
    })),
    fetchLog: [] as string[],
  };

  const execute = async (sql: string, values: unknown[] = []) => {
    const q = sql.replace(/\s+/gu, " ").trim();
    if (/^SELECT course_id, course_json FROM parent_course_catalog/iu.test(q)) {
      return [state.catalog];
    }
    if (/^SELECT event_json, created_at FROM parent_course_learning_events/iu.test(q)) {
      const [instId, userId, childId] = values;
      return [
        state.events
          .filter((e) => e.institution_id === instId && e.user_id === userId && e.child_id === childId)
          .sort((a, b) => b.event_sequence - a.event_sequence)
          .map((e) => ({ event_json: e.event_json, created_at: e.created_at })),
      ];
    }
    if (/^SELECT id FROM app_users WHERE id=\? AND institution_id=\?/iu.test(q)) {
      const [userId, instId] = values;
      return [state.users.filter((u) => u.id === userId && u.institution_id === instId).map((u) => ({ id: u.id }))];
    }
    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE job_id=\? AND institution_id=\? AND user_id=\?/iu.test(q)) {
      const [jobId, instId, userId] = values;
      return [state.jobs.filter((j) => j.job_id === jobId && j.institution_id === instId && j.user_id === userId)];
    }
    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE institution_id=\? AND user_id=\? AND request_id=\?/iu.test(q)) {
      const [instId, userId, reqId] = values;
      return [state.jobs.filter((j) => j.institution_id === instId && j.user_id === userId && j.request_id === reqId)];
    }
    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE institution_id=\? AND user_id=\? AND child_id=\? AND cache_key=\?/iu.test(q)) {
      const [instId, userId, childId, cacheKey] = values;
      return [state.jobs.filter((j) => j.institution_id === instId && j.user_id === userId && j.child_id === childId && j.cache_key === cacheKey && ["pending", "running", "completed"].includes(j.status))];
    }
    if (/^SELECT result_json FROM parent_course_recommendation_jobs/iu.test(q)) {
      const [instId, userId, childId] = values;
      return [state.jobs.filter((j) => j.institution_id === instId && j.user_id === userId && j.child_id === childId && j.status === "completed").slice(-1).map((j) => ({ result_json: j.result_json }))];
    }
    if (/^INSERT INTO parent_course_recommendation_jobs/iu.test(q)) {
      const [job_id, institution_id, user_id, child_id, request_id, cache_key, input_json, expires_at] = values as [string, string, string, string, string, string, unknown, Date];
      state.jobs.push({ job_id, institution_id, user_id, child_id, request_id, cache_key, status: "pending", input_json, result_json: null, error_text: null, created_at: new Date(), updated_at: new Date(), expires_at });
      return [{ affectedRows: 1 }];
    }
    if (/^UPDATE parent_course_recommendation_jobs SET status='unknown'/iu.test(q)) {
      return [{ affectedRows: 0 }];
    }
    if (/^UPDATE parent_course_recommendation_jobs SET status='running'/iu.test(q)) {
      const [jobId, instId, userId] = values;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.institution_id === instId && j.user_id === userId && j.status === "pending") {
          j.status = "running";
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }
    if (/^UPDATE parent_course_recommendation_jobs SET status='completed'/iu.test(q)) {
      const [result_json, jobId] = values;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.status === "running") {
          j.status = "completed";
          j.result_json = result_json;
          j.error_text = null;
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }
    if (/^UPDATE parent_course_recommendation_jobs SET status=\?,error_text=\?/iu.test(q)) {
      const [status, error_text, jobId] = values as [string, string, string];
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.status === "running") {
          j.status = status;
          j.error_text = error_text;
        }
      }
      return [{ affectedRows: 1 }];
    }
    if (/^SELECT model_identity,dimensions,vectors_json FROM parent_course_semantic_cache/iu.test(q)) {
      const [cacheKey] = values;
      return [state.semanticCache.filter((c) => c.cache_key === cacheKey)];
    }
    if (/^DELETE FROM parent_course_semantic_cache WHERE cache_key=\?/iu.test(q)) {
      const [cacheKey] = values;
      const before = state.semanticCache.length;
      state.semanticCache = state.semanticCache.filter((c) => c.cache_key !== cacheKey);
      return [{ affectedRows: before - state.semanticCache.length }];
    }
    if (/^INSERT INTO parent_course_semantic_cache/iu.test(q)) {
      const [cache_key, model_identity, dimensions, vectors_json, expires_at] = values as [string, string, number, unknown, Date];
      const idx = state.semanticCache.findIndex((c) => c.cache_key === cache_key);
      const row = { cache_key, model_identity, dimensions, vectors_json, expires_at };
      if (idx >= 0) state.semanticCache[idx] = row;
      else state.semanticCache.push(row);
      return [{ affectedRows: 1 }];
    }
    throw new Error(`Unexpected SQL in unit mock: ${q}`);
  };

  const globalWithPool = globalThis as GlobalWithDbPool;
  const prevPool = globalWithPool.__smartChildcareDbPool;
  const prevFetch = globalThis.fetch;
  const envKeys = ["AI_PROVIDER", "AI_API_KEY", "AI_BASE_URL", "AI_SERVICE_UNAVAILABLE", "AI_TEXT_MODEL", "AI_EMBEDDING_MODEL"] as const;
  const prevEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));

  process.env.AI_PROVIDER = "maas";
  process.env.AI_API_KEY = "unit-test-key";
  process.env.AI_BASE_URL = "http://127.0.0.1:9/compatible-mode/v1";
  process.env.AI_SERVICE_UNAVAILABLE = "0";
  process.env.AI_TEXT_MODEL = "unit-text-model";
  process.env.AI_EMBEDDING_MODEL = "unit-emb-model";

  globalWithPool.__smartChildcareDbPool = {
    execute,
    async getConnection() {
      return {
        async beginTransaction() {},
        execute,
        async commit() {},
        async rollback() {},
        release() {},
      };
    },
  } as unknown as Pool;

  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const href = String(url);
    state.fetchLog.push(href);
    if (href.endsWith("/chat/completions")) {
      const parsed = JSON.parse(String(init?.body ?? "{}"));
      const userMsg = JSON.parse(parsed.messages.find((m: { role: string }) => m.role === "user").content);
      return new Response(JSON.stringify({
        model: "unit-text-model",
        choices: [{ message: { content: JSON.stringify({ goals: userMsg.allowedGoals.slice(0, 2), reason: "单元测试对齐目标" }) } }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (href.endsWith("/embeddings")) {
      const parsed = JSON.parse(String(init?.body ?? "{}"));
      const inputs: string[] = Array.isArray(parsed.input) ? parsed.input : [String(parsed.input ?? "")];
      return new Response(JSON.stringify({
        model: "unit-emb-model",
        data: inputs.map((text, index) => ({
          index,
          embedding: [Math.sin(index + 1) + 1.5, Math.cos(text.length + 1) + 1.5, 0.7, 0.4],
        })),
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error(`Unexpected fetch: ${href}`);
  }) as typeof fetch;

  try {
    await fn(state);
  } finally {
    if (prevPool === undefined) delete globalWithPool.__smartChildcareDbPool;
    else globalWithPool.__smartChildcareDbPool = prevPool;
    globalThis.fetch = prevFetch;
    for (const k of envKeys) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
  }
}

test("G1 & G10: trimmed jobId/childId work cleanly and listCourseLearning skips corrupted event_json rows", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });

  await withMockedDbAndMaas({
    users: [{ id: user.id, institution_id: user.institutionId }],
    events: [
      {
        event_id: "evt-good",
        event_sequence: 2,
        institution_id: user.institutionId,
        user_id: user.id,
        child_id: "own-child",
        request_id: "req-good",
        course_id: "nutrition-signals",
        course_version: "2",
        event_type: "opened",
        event_json: JSON.stringify({ requestId: "req-good", courseId: "nutrition-signals", courseVersion: "2", type: "opened" }),
        created_at: new Date("2026-12-06T00:00:00Z"),
      },
      {
        event_id: "evt-corrupt",
        event_sequence: 1,
        institution_id: user.institutionId,
        user_id: user.id,
        child_id: "own-child",
        request_id: "req-corrupt",
        course_id: "nutrition-signals",
        course_version: "2",
        event_type: "opened",
        event_json: "{not-valid-json",
        created_at: new Date("2026-12-06T00:00:00Z"),
      },
    ],
    jobs: [
      {
        job_id: "job-trim-1",
        institution_id: user.institutionId,
        user_id: user.id,
        child_id: "own-child",
        request_id: "req-job-1",
        cache_key: "k1",
        status: "completed",
        input_json: "{}",
        result_json: null,
        error_text: null,
        created_at: new Date(),
        updated_at: new Date(),
        expires_at: new Date(Date.now() + 86_400_000),
      },
    ],
  }, async () => {
    const events = await listCourseLearning(scope, " own-child ");
    assert.equal(events.length, 1);
    assert.equal(events[0].requestId, "req-good");

    const catalogRes = await getParentCourses(scope, " own-child ");
    assert.equal(catalogRes.selectedChildId, "own-child");
    assert.equal(catalogRes.learning.length, 1);

    const job = await getCourseRecommendationJob(scope, " job-trim-1 ");
    assert.equal(job.jobId, "job-trim-1");
  });
});

test("G2: saveCourseLearning and createCourseRecommendationJob reject array/non-string/non-integer coercion with 400", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });
  const isBadReq = (err: unknown) => err instanceof ApiRouteError && err.status === 400 && err.code === "invalid_request";

  await withMockedDbAndMaas({ users: [{ id: user.id, institution_id: user.institutionId }] }, async () => {
    await assert.rejects(
      saveCourseLearning(scope, "nutrition-signals", { childId: "own-child", requestId: "arr-type", type: ["opened"] }),
      isBadReq,
    );
    await assert.rejects(
      saveCourseLearning(scope, "nutrition-signals", { childId: "own-child", requestId: "arr-fb", type: "feedback", feedback: ["helpful"] }),
      isBadReq,
    );
    for (const badBudget of [[10], "10", 10.5, NaN, Infinity]) {
      await assert.rejects(
        createCourseRecommendationJob(scope, { childId: "own-child", requestId: `bad-budget-${String(badBudget)}`, budgetMinutes: badBudget, module: "all" }),
        isBadReq,
      );
    }
  });
});

test("G3: runCourseRecommendationJob self-heals corrupted semantic cache and null previous.courseIds instead of ending unknown", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });

  await withMockedDbAndMaas({
    users: [{ id: user.id, institution_id: user.institutionId }],
    jobs: [
      {
        job_id: "prev-corrupt-courseids",
        institution_id: user.institutionId,
        user_id: user.id,
        child_id: "own-child",
        request_id: "req-prev",
        cache_key: "prev-key",
        status: "completed",
        input_json: "{}",
        result_json: JSON.stringify({ algorithmVersion: "care-combination-v1", courseIds: null }),
        error_text: null,
        created_at: new Date(Date.now() - 10_000),
        updated_at: new Date(Date.now() - 10_000),
        expires_at: new Date(Date.now() + 86_400_000),
      },
    ],
  }, async (state) => {
    const first = await createCourseRecommendationJob(scope, { childId: "own-child", requestId: "req-heal-1", budgetMinutes: 10, module: "all" });
    await runCourseRecommendationJob(scope, ` ${first.jobId} `);
    const done1 = await getCourseRecommendationJob(scope, first.jobId);
    assert.equal(done1.status, "completed");
    assert.equal(state.semanticCache.length, 1);

    // Corrupt cached semantic vectors with all-zero vectors matching dimensions & outer length
    const key = state.semanticCache[0].cache_key;
    const oldVectors = JSON.parse(String(state.semanticCache[0].vectors_json)) as number[][];
    state.semanticCache[0].vectors_json = JSON.stringify(oldVectors.map(() => [0, 0, 0, 0]));

    const second = await createCourseRecommendationJob(scope, { childId: "own-child", requestId: "req-heal-2", budgetMinutes: 20, module: "all" });
    await runCourseRecommendationJob(scope, second.jobId);
    const done2 = await getCourseRecommendationJob(scope, second.jobId);
    assert.equal(done2.status, "completed");
    const healed = state.semanticCache.find((c) => c.cache_key === key);
    assert.ok(healed);
    const healedVectors = JSON.parse(String(healed.vectors_json)) as number[][];
    assert.ok(healedVectors.every((v) => v.some((x) => x !== 0)));
  });
});

test("N1: runCourseRecommendationJob marks failed (not unknown or completed) when MaaS chat returns null, array, or blank reason", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });

  const cases = [
    { label: "json-null", content: "null", expectedError: "学习目标生成格式无效，请稍后重试。" },
    { label: "json-array", content: "[]", expectedError: "学习目标生成格式无效，请稍后重试。" },
    { label: "blank-reason", content: JSON.stringify({ goals: ["回应喂养"], reason: "   " }), expectedError: "学习目标生成不完整，没有生成占位推荐。" },
  ];

  await withMockedDbAndMaas({ users: [{ id: user.id, institution_id: user.institutionId }] }, async () => {
    const baseFetch = globalThis.fetch;
    for (const item of cases) {
      globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
        if (String(url).endsWith("/chat/completions")) {
          return new Response(JSON.stringify({
            model: "unit-text-model",
            choices: [{ message: { content: item.content } }],
          }), { status: 200, headers: { "content-type": "application/json" } });
        }
        return baseFetch(url, init);
      }) as typeof fetch;

      const created = await createCourseRecommendationJob(scope, {
        childId: "own-child",
        requestId: `req-n1-${item.label}`,
        budgetMinutes: 10,
        module: "all",
      });
      await runCourseRecommendationJob(scope, created.jobId);
      const finished = await getCourseRecommendationJob(scope, created.jobId);
      assert.equal(finished.status, "failed", `${item.label} must finish failed, never unknown or completed`);
      assert.equal(finished.error, item.expectedError);
      assert.equal(finished.result, null);
    }
  });
});

test("N2: saveCourseLearning rejects recommendationJobId with malformed courseIds: null using 403 forbidden_scope", async () => {
  const user: SessionUser = { id: "parent-a", name: "合成家长", avatar: "P", role: "家长", institutionId: "test-institution", childIds: ["own-child"], accountKind: "normal" };
  const snapshot = emptyInstitutionSnapshot("2026-10-31T00:00:00Z") as ApiExtendedSnapshot;
  snapshot.children = [{ id: "own-child", name: "合成儿童", institutionId: "test-institution", birthDate: "2025-01-01", gender: "女", allergies: [], heightCm: 0, weightKg: 0, guardians: [], className: "验收班", specialNotes: "", avatar: "C", parentUserId: "parent-a" }];
  const scope = await getSessionScope(user, { load: async () => snapshot, save: async () => {} });

  await withMockedDbAndMaas({
    users: [{ id: user.id, institution_id: user.institutionId }],
    jobs: [
      {
        job_id: "job-null-courseids",
        institution_id: user.institutionId,
        user_id: user.id,
        child_id: "own-child",
        request_id: "req-null-courseids",
        cache_key: "k-null",
        status: "completed",
        input_json: "{}",
        result_json: JSON.stringify({ algorithmVersion: "care-combination-v1", courseIds: null }),
        error_text: null,
        created_at: new Date(),
        updated_at: new Date(),
        expires_at: new Date(Date.now() + 86_400_000),
      },
    ],
  }, async () => {
    await assert.rejects(
      saveCourseLearning(scope, "nutrition-signals", {
        childId: "own-child",
        requestId: "req-save-null-courseids",
        type: "feedback",
        feedback: "helpful",
        recommendationJobId: "job-null-courseids",
      }),
      (err: unknown) => err instanceof ApiRouteError && err.status === 403 && err.code === "forbidden_scope",
    );
  });
});
