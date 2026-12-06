import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  COURSE_MODULE_ORDER,
  EXCLUDED_VIDEO_TOKENS,
  HARVARD_PZ_CANONICAL_URL,
  OLD_CATALOG_VERSION,
  SECTION_TEN_REFERENCES,
  SMARTEDU_CANONICAL_URLS,
  UNIFIED_ACCESS_DATE,
  assertNoBrokenUrlChars,
  extractAllStringUrls,
  findStaleThreeDomainUsages,
} from "./helpers/fixtures.mjs";
import {
  HttpSessionClient,
  createChildProfile,
  demoLogin,
  isAiRecommendationAllowed,
  isReadOnlyMode,
  loginNormalUser,
  loginReadOnlyParent,
  registerNormalParent,
  resolveBaseUrl,
} from "./helpers/http-auth.mjs";

const BASE_URL = resolveBaseUrl();
const READ_ONLY = isReadOnlyMode();
const ALLOW_ONE_AI = isAiRecommendationAllowed();

test("T4-API-01: /api/health returns 200 and unauthenticated parent-course endpoints return 401", async (t) => {
  if (!BASE_URL) {
    t.skip("BASE_URL not configured");
    return;
  }
  const anon = new HttpSessionClient(BASE_URL);
  const health = await anon.get("/api/health");
  assert.equal(health.status, 200, `Expected /api/health 200, got ${health.status}: ${health.text}`);
  assert.equal(health.json?.ok, true);
  assert.equal(health.json?.status, "ok");

  for (const [method, endpoint, body] of [
    ["GET", "/api/parent/courses", undefined],
    ["GET", "/api/parent/courses/nutrition-signals", undefined],
    ["POST", "/api/parent/courses/nutrition-signals/events", { childId: "c-4", requestId: "anon-1", type: "opened" }],
    ["POST", "/api/parent/course-recommendations", { childId: "c-4", requestId: "anon-2", budgetMinutes: 5, module: "all" }],
    ["GET", "/api/parent/course-recommendations/nonexistent-job", undefined],
  ]) {
    const res = await anon.request(endpoint, { method, body });
    assert.equal(res.status, 401, `${method} ${endpoint} without auth must return 401, got ${res.status}`);
  }
});

test("T4-API-02: Non-parent roles (u-teacher, u-admin) receive 403 with upgraded 七元课程 error message", async (t) => {
  if (!BASE_URL) {
    t.skip("BASE_URL not configured");
    return;
  }
  for (const accountId of ["u-teacher", "u-admin"]) {
    const { client, res: loginRes } = await demoLogin(BASE_URL, accountId);
    if (loginRes.status === 404 || loginRes.status === 403) {
      t.skip(`Demo login disabled or unavailable for ${accountId} (${loginRes.status})`);
      return;
    }
    assert.equal(loginRes.status, 200);
    const coursesRes = await client.get("/api/parent/courses");
    assert.equal(coursesRes.status, 403, `Expected 403 for ${accountId}, got ${coursesRes.status}`);
    assert.equal(coursesRes.json?.code, "forbidden_scope");
    assert.ok(
      String(coursesRes.json?.error || "").includes("七元课程"),
      `Expected upgraded 七元课程 error copy, got ${coursesRes.json?.error}`
    );
    assert.ok(!String(coursesRes.json?.error || "").includes("三元课程"));
  }
});

test("T4-API-03: Demo parent (u-parent, child=c-4 ~25m) loads 7-dimension catalog and rejects writes with 403", async (t) => {
  if (!BASE_URL) {
    t.skip("BASE_URL not configured");
    return;
  }
  const { client, res: loginRes } = await demoLogin(BASE_URL, "u-parent");
  if (loginRes.status !== 200) {
    t.skip(`Demo login unavailable (${loginRes.status})`);
    return;
  }

  const res = await client.get("/api/parent/courses?child=c-4");
  assert.equal(res.status, 200, `Expected 200 on GET /api/parent/courses?child=c-4, got ${res.status}: ${res.text}`);
  assert.equal(res.json?.ok, true);
  const data = res.json.data;
  assert.notEqual(data.catalogVersion, OLD_CATALOG_VERSION);
  assert.equal(data.selectedChildId, "c-4");
  assert.equal(data.canSave, false);
  assert.ok(Array.isArray(data.courses) && data.courses.length >= 7, "Expected 7-dimension courses for 25m child c-4");
  for (const key of COURSE_MODULE_ORDER) {
    assert.ok(
      data.courses.some((c) => c.module === key),
      `Demo catalog for c-4 missing dimension ${key}`
    );
  }

  const writeRes = await client.post(`/api/parent/courses/${encodeURIComponent(data.courses[0].id)}/events`, {
    childId: "c-4",
    requestId: `demo-deny-${randomUUID()}`,
    type: "opened",
  });
  assert.equal(writeRes.status, 403);

  const recRes = await client.post("/api/parent/course-recommendations", {
    childId: "c-4",
    requestId: `demo-rec-deny-${randomUUID()}`,
    budgetMinutes: 10,
    module: "all",
  });
  assert.equal(recRes.status, 403);
});

test("T4-API-04: Normal parent registration + 18m child onboarding loads age-filtered 7-dimension courses", async (t) => {
  if (!BASE_URL || READ_ONLY) {
    t.skip(!BASE_URL ? "BASE_URL not configured" : "Skipped write test in --read-only mode");
    return;
  }
  const parentA = await registerNormalParent(BASE_URL);
  const child18 = await createChildProfile(parentA.client, { ageMonth: 18 });

  const catalogRes = await parentA.client.get(`/api/parent/courses?child=${encodeURIComponent(child18.id)}`);
  assert.equal(catalogRes.status, 200);
  const data = catalogRes.json.data;
  assert.equal(data.canSave, true);
  assert.equal(data.ageMonths, 18);
  assert.ok(data.courses.length >= 7);

  for (const course of data.courses) {
    assert.ok(18 >= course.minAgeMonths && 18 <= course.maxAgeMonths);
    const detail = await parentA.client.get(
      `/api/parent/courses/${encodeURIComponent(course.id)}?child=${encodeURIComponent(child18.id)}`
    );
    assert.equal(detail.status, 200);
  }
});

test("T4-API-05: Interactive learning journey (opened -> answer -> practice -> feedback) + idempotency + 409 conflict", async (t) => {
  if (!BASE_URL || READ_ONLY) {
    t.skip(!BASE_URL ? "BASE_URL not configured" : "Skipped write test in --read-only mode");
    return;
  }
  const parent = await registerNormalParent(BASE_URL);
  const child = await createChildProfile(parent.client, { ageMonth: 24 });
  const listRes = await parent.client.get(`/api/parent/courses?child=${encodeURIComponent(child.id)}`);
  assert.equal(listRes.status, 200);
  const targetCourse =
    listRes.json.data.courses.find((c) => ["cognition", "language", "art", "life-care"].includes(c.module)) ??
    listRes.json.data.courses[0];
  assert.ok(targetCourse);

  const opened = await parent.client.post(`/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`, {
    childId: child.id,
    requestId: `e2e-open-${randomUUID()}`,
    type: "opened",
  });
  assert.equal(opened.status, 201);

  const answered = await parent.client.post(`/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`, {
    childId: child.id,
    requestId: `e2e-ans-${randomUUID()}`,
    type: "answer",
    answer: targetCourse.question.answer,
  });
  assert.equal(answered.status, 201);
  assert.equal(answered.json?.data?.correct, true);

  const practiceReqId = `e2e-prac-${randomUUID()}`;
  const practicePayload = {
    childId: child.id,
    requestId: practiceReqId,
    type: "practice",
    completed: true,
    note: "七元课程实测观察记录",
  };
  const prac1 = await parent.client.post(
    `/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`,
    practicePayload
  );
  assert.equal(prac1.status, 201);

  const pracReplay = await parent.client.post(
    `/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`,
    { note: practicePayload.note, completed: true, type: "practice", requestId: practiceReqId, childId: child.id }
  );
  assert.equal(pracReplay.status, 201);

  const pracConflict = await parent.client.post(
    `/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`,
    { childId: child.id, requestId: practiceReqId, type: "practice", completed: false }
  );
  assert.equal(pracConflict.status, 409);

  const fb = await parent.client.post(`/api/parent/courses/${encodeURIComponent(targetCourse.id)}/events`, {
    childId: child.id,
    requestId: `e2e-fb-${randomUUID()}`,
    type: "feedback",
    feedback: "helpful",
  });
  assert.equal(fb.status, 201);

  // Fresh login session sees all 4 persisted events
  const { client: freshSession, res: loginRes } = await loginNormalUser(BASE_URL, {
    username: parent.username,
    password: parent.password,
  });
  assert.equal(loginRes.status, 200);
  const reloaded = await freshSession.get(`/api/parent/courses?child=${encodeURIComponent(child.id)}`);
  assert.equal(reloaded.status, 200);
  assert.equal(reloaded.json.data.learning.length, 4);
});

test("T4-API-06: Cross-parent isolation denies access to another parent's child and learning events", async (t) => {
  if (!BASE_URL || READ_ONLY) {
    t.skip(!BASE_URL ? "BASE_URL not configured" : "Skipped write test in --read-only mode");
    return;
  }
  const parentA = await registerNormalParent(BASE_URL);
  const childA = await createChildProfile(parentA.client, { ageMonth: 20 });
  const parentB = await registerNormalParent(BASE_URL);

  const readDenied = await parentB.client.get(`/api/parent/courses?child=${encodeURIComponent(childA.id)}`);
  assert.ok([403, 404].includes(readDenied.status), `Expected 403/404, got ${readDenied.status}`);

  const writeDenied = await parentB.client.post("/api/parent/courses/nutrition-signals/events", {
    childId: childA.id,
    requestId: `cross-${randomUUID()}`,
    type: "opened",
  });
  assert.ok([403, 404].includes(writeDenied.status), `Expected 403/404, got ${writeDenied.status}`);
});

test("T4-API-07: API catalog & curriculum response enforces normalized URLs, 10 sections, and zero stale copy", async (t) => {
  if (!BASE_URL) {
    t.skip("BASE_URL not configured");
    return;
  }
  const auth = await loginReadOnlyParent(BASE_URL);
  if (!auth.ok) {
    t.skip(`Parent login unavailable (${auth.res.status})`);
    return;
  }
  const endpoint = auth.mode === "demo" ? "/api/parent/courses?child=c-4" : "/api/parent/courses";
  const res = await auth.client.get(endpoint);
  assert.equal(res.status, 200);
  const jsonText = JSON.stringify(res.json.data, null, 2);
  const stale = findStaleThreeDomainUsages(jsonText);
  assert.deepEqual(stale, [], `Stale 三元课程 in API response: ${stale.join("; ")}`);

  const allUrls = extractAllStringUrls(res.json.data);
  assert.ok(allUrls.length >= 3, "Expected external reference/video URLs in API response");
  for (const url of allUrls) {
    assertNoBrokenUrlChars(url, "API response URL");
    assert.ok(!/[\u4e00-\u9fff]/u.test(url), `API URL must not glue Chinese text: ${url}`);
    new URL(url);
  }
  assert.ok(
    allUrls.includes(HARVARD_PZ_CANONICAL_URL),
    `Expected normalized Harvard PZ URL (${HARVARD_PZ_CANONICAL_URL}) in API courses/curriculum`
  );
  assert.ok(
    allUrls.includes(SMARTEDU_CANONICAL_URLS[0]),
    `Expected SmartEdu URL (${SMARTEDU_CANONICAL_URLS[0]}) in API courses/curriculum`
  );

  for (const course of res.json.data.courses) {
    if (course.video?.url) {
      assertNoBrokenUrlChars(course.video.url, `Course ${course.id} video URL`);
    }
  }
  if (res.json.data.curriculum) {
    const currText = JSON.stringify(res.json.data.curriculum, null, 2);
    assert.ok(currText.includes(HARVARD_PZ_CANONICAL_URL), "Missing normalized Harvard PZ URL in API curriculum");
    assert.ok(currText.includes(UNIFIED_ACCESS_DATE), "Missing unified access date in API curriculum");
    for (const ref of SECTION_TEN_REFERENCES) {
      assert.ok(currText.includes(ref.url), `Missing Section 10 URL ${ref.url} in API curriculum`);
    }
  }
});

test("T4-API-08: Recommendation validation (400/403) and optional gated live 7-dim recommendation isolation", async (t) => {
  if (!BASE_URL) {
    t.skip("BASE_URL not configured");
    return;
  }
  if (READ_ONLY || !ALLOW_ONE_AI) {
    const { client, res: loginRes } = await demoLogin(BASE_URL, "u-parent");
    if (loginRes.status !== 200) {
      t.skip("Demo login unavailable and write/AI mode disabled");
      return;
    }
    const denied = await client.post("/api/parent/course-recommendations", {
      childId: "c-4",
      requestId: `ro-rec-${randomUUID()}`,
      budgetMinutes: 10,
      module: "cognition",
    });
    assert.equal(denied.status, 403);
    return;
  }

  const parent = await registerNormalParent(BASE_URL);
  const child = await createChildProfile(parent.client, { ageMonth: 25 });

  const badMod = await parent.client.post("/api/parent/course-recommendations", {
    childId: child.id,
    requestId: `bad-mod-${randomUUID()}`,
    budgetMinutes: 10,
    module: "three-domains",
  });
  assert.equal(badMod.status, 400);

  const badBudget = await parent.client.post("/api/parent/course-recommendations", {
    childId: child.id,
    requestId: `bad-budget-${randomUUID()}`,
    budgetMinutes: 15,
    module: "all",
  });
  assert.equal(badBudget.status, 400);

  const created = await parent.client.post("/api/parent/course-recommendations", {
    childId: child.id,
    requestId: `live-ai-${randomUUID()}`,
    budgetMinutes: 10,
    module: "all",
  });
  assert.ok([200, 202, 503].includes(created.status), `Unexpected status ${created.status}: ${created.text}`);
  if (created.status === 503) return;

  let job = created.json.data;
  const deadline = Date.now() + 90_000;
  while (["pending", "running"].includes(job.status) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const poll = await parent.client.get(`/api/parent/course-recommendations/${encodeURIComponent(job.jobId)}`);
    assert.equal(poll.status, 200);
    job = poll.json.data;
  }
  assert.ok(["completed", "failed"].includes(job.status), `Unexpected final status ${job.status}`);
  if (job.status === "completed" && job.result) {
    const catalogRes = await parent.client.get(`/api/parent/courses?child=${encodeURIComponent(child.id)}`);
    const catalogCourses = catalogRes.json.data.courses;
    for (const recId of job.result.courseIds) {
      const course = catalogCourses.find((c) => c.id === recId);
      assert.ok(course, `Recommended course ${recId} missing from catalog`);
      assert.notEqual(course.recommendable, false, `Non-recommendable course ${recId} leaked into live AI recommendation`);
      const url = course.video?.url ?? "";
      for (const tok of EXCLUDED_VIDEO_TOKENS) {
        assert.ok(!url.includes(tok), `Excluded reference video ${tok} leaked into live recommendation`);
      }
    }
  }
});
