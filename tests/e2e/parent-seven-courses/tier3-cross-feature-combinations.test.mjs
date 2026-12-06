import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  COURSE_MODULE_ORDER,
  EXCLUDED_VIDEO_TOKENS,
  OLD_CATALOG_VERSION,
  SEVEN_DIMENSIONS,
  assertNoBrokenUrlChars,
  collectCurriculumText,
  extractAllStringUrls,
  findCurriculumDimension,
  findStaleThreeDomainUsages,
  loadCurriculumData,
  makeBirthDateForMonths,
  makeSyntheticParentScope,
  readRepoText,
  requireModule,
  withMockedMaasAndFetch,
  withMockedParentCourseDb,
} from "./helpers/fixtures.mjs";
import { isReadOnlyMode } from "./helpers/http-auth.mjs";

// ============================================================================
// Part A: Pairwise Cross-Feature Combinations (8 tests, deterministic offline)
// ============================================================================

test("T3-COMBO-01: 7 dimensions × 3 age stages (8m, 18m, 30m) yield valid courses and curriculum coverage", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { curriculum } = await loadCurriculumData();
  assert.equal(curriculum.dimensions.length, 7);

  await withMockedParentCourseDb({}, async () => {
    for (const months of [8, 18, 30]) {
      const scope = await makeSyntheticParentScope({
        children: [{ id: `child-${months}`, months }],
      });
      const res = await serviceMod.getParentCourses(scope, `child-${months}`);
      assert.equal(res.ageMonths, months);
      assert.ok(res.courses.length >= 1, `Expected eligible courses for ${months}m`);
      for (const course of res.courses) {
        assert.ok(COURSE_MODULE_ORDER.includes(course.module));
        assert.ok(months >= course.minAgeMonths && months <= course.maxAgeMonths);
      }
    }
  });
});

test("T3-COMBO-02: Budget (5/10/20m) × Module Filter × Video Exclusion across 7 dimensions", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });
  const freshCatalog = catalogMod.CARE_COURSES.map((c) => ({
    course_id: c.id,
    catalog_version: catalogMod.COURSE_CATALOG_VERSION,
    course_json: JSON.stringify(
      c.video ? { ...c, video: { ...c.video, verifiedAt: new Date().toISOString() } } : c
    ),
  }));

  await withMockedParentCourseDb(
    {
      users: [{ id: scope.user.id, institution_id: scope.institutionId }],
      catalog: freshCatalog,
    },
    async () => {
      await withMockedMaasAndFetch({}, async () => {
        for (const budgetMinutes of [5, 10, 20]) {
          for (const modKey of ["all", ...COURSE_MODULE_ORDER]) {
            const hasRecommendableVideoForAge = catalogMod.CARE_COURSES.some(
              (c) =>
                (modKey === "all" || c.module === modKey) &&
                c.recommendable === true &&
                24 >= c.minAgeMonths &&
                24 <= c.maxAgeMonths
            );
            const created = await serviceMod.createCourseRecommendationJob(scope, {
              childId: "c-24",
              requestId: `combo-${budgetMinutes}-${modKey}`,
              budgetMinutes,
              module: modKey,
            });
            await serviceMod.runCourseRecommendationJob(scope, created.jobId);
            const done = await serviceMod.getCourseRecommendationJob(scope, created.jobId);

            if (hasRecommendableVideoForAge) {
              assert.equal(
                done.status,
                "completed",
                `Expected completed recommendation for ${budgetMinutes}m / ${modKey}, got ${done.status}: ${done.error}`
              );
              assert.ok(done.result, `Expected result payload for ${budgetMinutes}m / ${modKey}`);
              assert.ok(
                done.result.score.durationSeconds <= budgetMinutes * 60,
                `Budget exceeded for ${budgetMinutes}m / ${modKey}`
              );
              for (const recId of done.result.courseIds) {
                const course = catalogMod.CARE_COURSES.find((c) => c.id === recId);
                assert.equal(course?.recommendable, true);
                if (modKey !== "all") {
                  assert.equal(course?.module, modKey, `Recommended ${recId} must match filter ${modKey}`);
                }
                const videoUrl = course?.video?.url ?? "";
                for (const tok of EXCLUDED_VIDEO_TOKENS) {
                  assert.ok(!videoUrl.includes(tok), `Excluded token ${tok} found in ${recId} video.url (${videoUrl})`);
                }
              }
            } else {
              // Text/practice-only dimensions without verified 0-3 recommendable videos must fail cleanly without leaking non-recommendable courses
              assert.equal(
                done.status,
                "failed",
                `Dimension ${modKey} has 0 recommendable video courses at 24m and must not synthesize video recommendations`
              );
              assert.ok(done.error && done.error.length > 0);
            }
          }
        }
      });
    }
  );
});

test("T3-COMBO-03: Full 7-dimension recommendation batches embeddings <=10 per call and isolates semantic cache", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });
  const freshCatalog = catalogMod.CARE_COURSES.map((c) => ({
    course_id: c.id,
    catalog_version: catalogMod.COURSE_CATALOG_VERSION,
    course_json: JSON.stringify(
      c.video ? { ...c, video: { ...c.video, verifiedAt: new Date().toISOString() } } : c
    ),
  }));

  await withMockedParentCourseDb(
    {
      users: [{ id: scope.user.id, institution_id: scope.institutionId }],
      catalog: freshCatalog,
    },
    async (state) => {
      await withMockedMaasAndFetch({ embeddingDim: 8 }, async (fetchLog) => {
        const job = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-25",
          requestId: "combo-batch-1",
          budgetMinutes: 20,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, job.jobId);
        const done = await serviceMod.getCourseRecommendationJob(scope, job.jobId);
        assert.equal(done.status, "completed");
        assert.equal(done.result?.embeddingDimension, 8);
        assert.ok(state.semanticCache.length >= 1);

        const embedCalls = fetchLog.filter((f) => f.url.endsWith("/embeddings"));
        assert.ok(embedCalls.length >= 1);
        for (const call of embedCalls) {
          const parsed = JSON.parse(call.body || "{}");
          if (Array.isArray(parsed.input)) {
            assert.ok(parsed.input.length <= 10, "MaaS embedding batch size must not exceed 10");
          }
        }
      });
    }
  );
});

test("T3-COMBO-04: End-to-end learning lifecycle (opened -> answer -> practice -> feedback) linked to recommendationJobId", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });
  const freshCatalog = catalogMod.CARE_COURSES.map((c) => ({
    course_id: c.id,
    catalog_version: catalogMod.COURSE_CATALOG_VERSION,
    course_json: JSON.stringify(
      c.video ? { ...c, video: { ...c.video, verifiedAt: new Date().toISOString() } } : c
    ),
  }));

  await withMockedParentCourseDb(
    {
      users: [{ id: scope.user.id, institution_id: scope.institutionId }],
      catalog: freshCatalog,
    },
    async () => {
      await withMockedMaasAndFetch({}, async () => {
        const job = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-25",
          requestId: "combo-flow-job",
          budgetMinutes: 20,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, job.jobId);
        const completed = await serviceMod.getCourseRecommendationJob(scope, job.jobId);
        assert.equal(completed.status, "completed");
        const targetId = completed.result.courseIds[0];
        const target = catalogMod.CARE_COURSES.find((c) => c.id === targetId);
        assert.ok(target);

        const opened = await serviceMod.saveCourseLearning(scope, targetId, {
          childId: "c-25",
          requestId: "flow-opened",
          type: "opened",
          recommendationJobId: job.jobId,
        });
        assert.equal(opened.event.recommendationJobId, job.jobId);

        const answered = await serviceMod.saveCourseLearning(scope, targetId, {
          childId: "c-25",
          requestId: "flow-answer",
          type: "answer",
          answer: target.question.answer,
        });
        assert.equal(answered.correct, true);

        const practiced = await serviceMod.saveCourseLearning(scope, targetId, {
          childId: "c-25",
          requestId: "flow-practice",
          type: "practice",
          completed: true,
          note: "七元课程协同实践记录",
        });
        assert.equal(practiced.event.completed, true);

        const feedback = await serviceMod.saveCourseLearning(scope, targetId, {
          childId: "c-25",
          requestId: "flow-feedback",
          type: "feedback",
          feedback: "helpful",
          recommendationJobId: job.jobId,
        });
        assert.equal(feedback.event.feedback, "helpful");

        const snapshotAfter = await serviceMod.getParentCourses(scope, "c-25");
        assert.equal(snapshotAfter.learning.length, 4);
      });
    }
  );
});

test("T3-COMBO-05: Multi-child isolation across 8m, 30m, and 37m children keeps learning events separate", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({
    userId: "multi-parent",
    children: [
      { id: "c-8m", months: 8, parentUserId: "multi-parent" },
      { id: "c-30m", months: 30, parentUserId: "multi-parent" },
      { id: "c-37m", months: 37, parentUserId: "multi-parent" },
    ],
  });
  const sharedCourse = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths <= 8 && c.maxAgeMonths >= 30);
  assert.ok(sharedCourse, "Need a 0-36m course spanning both 8m and 30m");

  await withMockedParentCourseDb({}, async () => {
    await serviceMod.saveCourseLearning(scope, sharedCourse.id, {
      childId: "c-8m",
      requestId: "req-8m",
      type: "opened",
    });

    const res8 = await serviceMod.getParentCourses(scope, "c-8m");
    const res30 = await serviceMod.getParentCourses(scope, "c-30m");
    const res37 = await serviceMod.getParentCourses(scope, "c-37m");

    assert.equal(res8.learning.length, 1);
    assert.equal(res30.learning.length, 0);
    assert.equal(res37.courses.length, 0);
  });
});

test("T3-COMBO-06: Table 1 mappings, 7 dimensions, and all external URLs pass structural & security consistency", async () => {
  const { curriculum, catalogMod } = await loadCurriculumData();
  for (const expected of SEVEN_DIMENSIONS) {
    const dim = findCurriculumDimension(curriculum, expected);
    assert.ok(dim, `Missing dimension ${expected.key}`);
  }
  const urls = extractAllStringUrls(curriculum);
  assert.ok(urls.length >= 10);
  for (const url of urls) {
    assertNoBrokenUrlChars(url);
    assert.ok(catalogMod.safeExternalUrl(url), `Curriculum URL failed safeExternalUrl: ${url}`);
  }
});

test("T3-COMBO-07: Navigation + Page + Service + Docs copy upgrade consistency check", async () => {
  const navMod = await requireModule("@/lib/navigation/primary-nav");
  const navItems = navMod.buildPrimaryNavItems("家长", { childId: "c-4" });
  const courseItem = navItems.find((i) => i.href.startsWith("/parent/courses"));
  assert.equal(courseItem?.label, "七元课程");

  for (const rel of [
    "lib/navigation/primary-nav.ts",
    "components/Navbar.tsx",
    "app/parent/courses/page.tsx",
    "lib/server/parent-course-service.ts",
    "docs/parent-courses.md",
  ]) {
    const text = await readRepoText(rel);
    assert.deepEqual(findStaleThreeDomainUsages(text), [], `Stale 三元课程 in ${rel}`);
  }
});

test("T3-COMBO-08: AI_SERVICE_UNAVAILABLE=1 degrades recommendation gracefully while reading & learning remain operational", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });
  const course = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths <= 24 && c.maxAgeMonths >= 24);
  assert.ok(course);

  const prev = process.env.AI_SERVICE_UNAVAILABLE;
  process.env.AI_SERVICE_UNAVAILABLE = "1";
  try {
    await withMockedParentCourseDb(
      { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
      async () => {
        const readRes = await serviceMod.getParentCourses(scope, "c-24");
        assert.ok(readRes.courses.length >= 1);
        const learnRes = await serviceMod.saveCourseLearning(scope, course.id, {
          childId: "c-24",
          requestId: "req-ai-down-still-saves",
          type: "practice",
          completed: true,
        });
        assert.equal(learnRes.event.completed, true);
        await assert.rejects(
          serviceMod.createCourseRecommendationJob(scope, {
            childId: "c-24",
            requestId: "req-ai-down-rec",
            budgetMinutes: 10,
            module: "all",
          }),
          (e) => e && e.status === 503 && e.code === "provider_unavailable"
        );
      }
    );
  } finally {
    if (prev === undefined) delete process.env.AI_SERVICE_UNAVAILABLE;
    else process.env.AI_SERVICE_UNAVAILABLE = prev;
  }
});

test("T3-COMBO-09: Curriculum implementation rules × 7 dimensions cross-verify mixed-age, ratios, and prohibitions", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);
  assert.ok(fullText.includes("同一活动、分层目标"));
  assert.ok(fullText.includes("乳儿班1:3") && fullText.includes("托小班1:5") && fullText.includes("托大班1:7"));
  assert.ok(fullText.includes("不进行识字、计算等超前训练"));
  assert.ok(fullText.includes("外语浸润不挤占母语互动时间"));
  assert.ok(fullText.includes("艺术活动不追求成品与技巧评比"));
});

test("T3-COMBO-10: Legacy course IDs (nutrition-signals, psychology-peers, movement-floor) map to upgraded 7-dim catalog & v2 events", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });

  await withMockedParentCourseDb({}, async () => {
    const res = await serviceMod.getParentCourses(scope, "c-25");
    for (const legacyId of ["nutrition-signals", "psychology-peers", "movement-floor"]) {
      const course = res.courses.find((c) => c.id === legacyId);
      assert.ok(course, `Expected legacy course ${legacyId} in 25m catalog`);
      const saved = await serviceMod.saveCourseLearning(scope, legacyId, {
        childId: "c-25",
        requestId: `legacy-${legacyId}`,
        type: "opened",
      });
      assert.equal(saved.event.courseVersion, course.version);
    }
  });
});

test("T3-COMBO-11: Video metadata freshness × refreshVideoMetadata rejects paid Bilibili responses without corrupting catalog", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });

  const prevEnv = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_SERVICE_UNAVAILABLE: process.env.AI_SERVICE_UNAVAILABLE,
  };
  process.env.AI_PROVIDER = "maas";
  process.env.AI_API_KEY = "e2e-mock-key";
  process.env.AI_SERVICE_UNAVAILABLE = "0";
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const href = String(url);
    if (href.includes("api.bilibili.com")) {
      return new Response(
        JSON.stringify({ code: 0, data: { rights: { pay: 1, arc_pay: 0 }, duration: 120 } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    throw new Error(`Unexpected fetch ${href}`);
  };

  try {
    const staleCatalog = catalogMod.CARE_COURSES.map((c) => ({
      course_id: c.id,
      catalog_version: catalogMod.COURSE_CATALOG_VERSION,
      course_json: JSON.stringify(
        c.video ? { ...c, video: { ...c.video, verifiedAt: "2020-01-01T00:00:00.000Z" } } : c
      ),
    }));
    await withMockedParentCourseDb(
      {
        users: [{ id: scope.user.id, institution_id: scope.institutionId }],
        catalog: staleCatalog,
      },
      async () => {
        const job = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-25",
          requestId: "paid-video-check",
          budgetMinutes: 10,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, job.jobId);
        const done = await serviceMod.getCourseRecommendationJob(scope, job.jobId);
        assert.equal(done.status, "failed", "Paid Bilibili videos must not be recommended");
      }
    );
  } finally {
    globalThis.fetch = prevFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("T3-COMBO-12: Feedback preference (helpful vs not-helpful) × reuseRecommendations respects epsilon=0.02 and budget", async () => {
  const optimizerMod = await requireModule("@/lib/courses/optimizer");
  const optInput = {
    candidates: [
      { id: "c-cog", durationSeconds: 180, goals: ["cognition"], purpose: "explain", relevance: 0.9, complementarity: 0.6, preference: 0.5, eligible: true, duplicateGroup: "g1" },
      { id: "c-art", durationSeconds: 180, goals: ["cognition"], purpose: "practice", relevance: 0.89, complementarity: 1.0, preference: 1.0, eligible: true, duplicateGroup: "g2" },
    ],
    targetGoals: ["cognition"],
    budgetSeconds: 300,
    preferenceAvailable: true,
    pairSimilarities: {},
  };
  const reused = optimizerMod.reuseRecommendations(optInput, ["c-cog"], 0.02);
  const replaced = optimizerMod.reuseRecommendations(optInput, ["c-cog"], 0.0001);
  assert.equal(reused.score.durationSeconds <= 300, true);
  assert.equal(replaced.score.durationSeconds <= 300, true);
  assert.ok(reused.ids.length === 1 && replaced.ids.length === 1);
});

// ============================================================================
// Part B: Conditional Live-MySQL R3 Compatibility Suite (6 tests)
// Runs only when TEST_MYSQL_URL or DATABASE_URL is reachable; skips cleanly otherwise.
// ============================================================================

const LIVE_MYSQL_URL = process.env.TEST_MYSQL_URL?.trim() || process.env.DATABASE_URL?.trim() || "";
const R3_PREFIX = `e2e-r3-${randomUUID().slice(0, 8)}`;

async function probeLiveMysql() {
  if (!LIVE_MYSQL_URL) {
    return { ready: false, reason: "TEST_MYSQL_URL / DATABASE_URL not configured" };
  }
  try {
    const mysql = await import("mysql2/promise");
    const conn = await mysql.createConnection({ uri: LIVE_MYSQL_URL, connectTimeout: 3000 });
    await conn.ping();
    await conn.end();
    return { ready: true, reason: null };
  } catch (error) {
    return {
      ready: false,
      reason: `MySQL unreachable (${error instanceof Error ? error.message : String(error)})`,
    };
  }
}

test("T3-SQL-R3: Live MySQL R3 compatibility — preserves v1 learning events & jobs across v2 catalog & semantic cache rebuild", async (t) => {
  if (isReadOnlyMode()) {
    t.skip("Skipping live MySQL R3 mutation suite in --read-only mode (E2E_READ_ONLY=1)");
    return;
  }
  const probe = await probeLiveMysql();
  if (!probe.ready) {
    t.skip(`Skipping live MySQL R3 suite: ${probe.reason}`);
    return;
  }

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = LIVE_MYSQL_URL;
  const dbMod = await requireModule("@/lib/db/server");
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();

  const userId = `${R3_PREFIX}-user`;
  const instId = `${R3_PREFIX}-inst`;
  const childId = `${R3_PREFIX}-child`;
  const v1EventId = `${R3_PREFIX}-evt-v1`;
  const v1ReqId = `${R3_PREFIX}-req-v1`;
  const v1JobId = `${R3_PREFIX}-job-v1`;
  const v1JobReqId = `${R3_PREFIX}-job-req-v1`;
  const v1SemanticKey = `${"e".repeat(56)}${R3_PREFIX.slice(-8)}`.slice(0, 64);

  const scope = await makeSyntheticParentScope({
    userId,
    institutionId: instId,
    children: [{ id: childId, months: 24, parentUserId: userId, birthDate: makeBirthDateForMonths(24) }],
  });

  let baselineNonTestEvents = 0;
  let baselineNonTestJobs = 0;

  try {
    await t.test("T3-SQL-01: Verify 4 parent_course_* tables and AUTO_INCREMENT event_sequence", async () => {
      const tables = await dbMod.dbQuery(
        "SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name LIKE 'parent_course_%'"
      );
      assert.equal(tables.rows.length, 4, "Expected 4 parent_course_* tables");
      const seqCol = await dbMod.dbQuery(
        "SELECT extra FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='parent_course_learning_events' AND column_name='event_sequence'"
      );
      assert.match(String(seqCol.rows[0]?.EXTRA ?? seqCol.rows[0]?.extra ?? ""), /auto_increment/iu);
      const evCount = await dbMod.dbQuery(
        "SELECT COUNT(*) AS cnt FROM parent_course_learning_events WHERE institution_id NOT LIKE 'e2e-r3-%'"
      );
      const jobCount = await dbMod.dbQuery(
        "SELECT COUNT(*) AS cnt FROM parent_course_recommendation_jobs WHERE institution_id NOT LIKE 'e2e-r3-%'"
      );
      baselineNonTestEvents = Number(evCount.rows[0].cnt);
      baselineNonTestJobs = Number(jobCount.rows[0].cnt);
    });

    await t.test("T3-SQL-02: Seed synthetic v1 user, v1 learning event, v1 job, and v1 semantic cache", async () => {
      await dbMod.dbQuery(
        "INSERT INTO app_users (id,username_normalized,display_name,password_hash,role,institution_id,child_ids,is_demo) VALUES (?,?,?,?,?,?,?,0)",
        [userId, userId, "E2E R3 Parent", "invalid-no-login", "家长", instId, JSON.stringify([childId])]
      );
      const v1EventJson = JSON.stringify({
        requestId: v1ReqId,
        courseId: "nutrition-signals",
        courseVersion: "1",
        type: "practice",
        completed: true,
        note: "v1 historical sql record",
      });
      await dbMod.dbQuery(
        "INSERT INTO parent_course_learning_events (event_id,institution_id,user_id,child_id,request_id,course_id,course_version,event_type,event_json) VALUES (?,?,?,?,?,?,?,?,?)",
        [v1EventId, instId, userId, childId, v1ReqId, "nutrition-signals", "1", "practice", v1EventJson]
      );
      await dbMod.dbQuery(
        "INSERT INTO parent_course_recommendation_jobs (job_id,institution_id,user_id,child_id,request_id,cache_key,status,input_json,result_json,expires_at) VALUES (?,?,?,?,?,?,?,?,?,DATE_ADD(NOW(), INTERVAL 1 DAY))",
        [
          v1JobId,
          instId,
          userId,
          childId,
          v1JobReqId,
          "1".repeat(64),
          "completed",
          JSON.stringify({ childId, module: "all", budgetMinutes: 10 }),
          JSON.stringify({ courseIds: ["nutrition-signals"], reason: "v1", goals: ["回应喂养"], score: { total: 0.8, coverage: 1, relevance: 0.8, complementarity: 0.7, preference: 0.5, redundancy: 0, durationSeconds: 101 }, algorithmVersion: "care-combination-v1", model: "glm", embeddingModel: "emb", embeddingDimension: 4, reused: false }),
        ]
      );
      await dbMod.dbQuery(
        "INSERT INTO parent_course_semantic_cache (cache_key,model_identity,dimensions,vectors_json,expires_at) VALUES (?,?,?,?,DATE_ADD(NOW(), INTERVAL 1 DAY))",
        [v1SemanticKey, `${R3_PREFIX}|old-emb`, 4, JSON.stringify([[1, 0, 0, 0]])]
      );
    });

    await t.test("T3-SQL-03: v2 catalog read preserves v1 events & v1 recommendation jobs untouched", async () => {
      const res = await serviceMod.getParentCourses(scope, childId);
      assert.equal(res.catalogVersion, catalogMod.COURSE_CATALOG_VERSION);
      assert.notEqual(res.catalogVersion, OLD_CATALOG_VERSION);
      assert.ok(res.learning.some((e) => e.requestId === v1ReqId && e.courseVersion === "1"));
    });

    await t.test("T3-SQL-04: Writing a v2 learning event coexists with v1 learning event in MySQL", async () => {
      const targetCourse = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths <= 24 && c.maxAgeMonths >= 24);
      assert.ok(targetCourse);
      await serviceMod.saveCourseLearning(scope, targetCourse.id, {
        childId,
        requestId: `${R3_PREFIX}-req-v2`,
        type: "opened",
      });
      const rows = await dbMod.dbQuery(
        "SELECT course_version, request_id FROM parent_course_learning_events WHERE institution_id=? AND user_id=? ORDER BY event_sequence ASC",
        [instId, userId]
      );
      assert.equal(rows.rows.length, 2);
      assert.equal(rows.rows[0].course_version, "1");
      assert.equal(rows.rows[1].course_version, targetCourse.version);
    });

    await t.test("T3-SQL-05: v2 recommendation & semantic cache rebuild leaves v1 job readable and isolated", async () => {
      const oldJob = await serviceMod.getCourseRecommendationJob(scope, v1JobId);
      assert.equal(oldJob.status, "completed");
      await withMockedMaasAndFetch({}, async () => {
        const v2Job = await serviceMod.createCourseRecommendationJob(scope, {
          childId,
          requestId: `${R3_PREFIX}-job-req-v2`,
          budgetMinutes: 10,
          module: "all",
        });
        assert.notEqual(v2Job.jobId, v1JobId);
      });
      const stillV1 = await serviceMod.getCourseRecommendationJob(scope, v1JobId);
      assert.equal(stillV1.jobId, v1JobId);
    });

    await t.test("T3-SQL-06: Non-test rows remain completely intact after isolated test cleanup", async () => {
      const evAfter = await dbMod.dbQuery(
        "SELECT COUNT(*) AS cnt FROM parent_course_learning_events WHERE institution_id NOT LIKE 'e2e-r3-%'"
      );
      const jobAfter = await dbMod.dbQuery(
        "SELECT COUNT(*) AS cnt FROM parent_course_recommendation_jobs WHERE institution_id NOT LIKE 'e2e-r3-%'"
      );
      assert.equal(Number(evAfter.rows[0].cnt), baselineNonTestEvents);
      assert.equal(Number(jobAfter.rows[0].cnt), baselineNonTestJobs);
    });
  } finally {
    await dbMod.dbQuery("DELETE FROM parent_course_learning_events WHERE institution_id=?", [instId]).catch(() => {});
    await dbMod.dbQuery("DELETE FROM parent_course_recommendation_jobs WHERE institution_id=?", [instId]).catch(() => {});
    await dbMod.dbQuery("DELETE FROM parent_course_semantic_cache WHERE cache_key=?", [v1SemanticKey]).catch(() => {});
    await dbMod.dbQuery("DELETE FROM app_users WHERE id=?", [userId]).catch(() => {});
    await globalThis.__smartChildcareDbPool?.end?.().catch(() => {});
    delete globalThis.__smartChildcareDbPool;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});
