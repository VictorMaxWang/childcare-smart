import assert from "node:assert/strict";
import test from "node:test";
import {
  ALL_CANONICAL_EXTERNAL_URLS,
  COURSE_MODULE_ORDER,
  EXCLUDED_VIDEO_TOKENS,
  HARVARD_PZ_CANONICAL_URL,
  IMPLEMENTATION_RULES,
  OLD_CATALOG_VERSION,
  SECTION_TEN_REFERENCES,
  UNIFIED_ACCESS_DATE,
  assertNoBrokenUrlChars,
  extractAllStringUrls,
  findStaleThreeDomainUsages,
  loadCurriculumData,
  makeSyntheticParentScope,
  readRepoText,
  requireModule,
  withMockedMaasAndFetch,
  withMockedParentCourseDb,
} from "./helpers/fixtures.mjs";

const statusCodeIs = (status, code) => (error) =>
  Boolean(
    error &&
      typeof error === "object" &&
      error.status === status &&
      (!code || error.code === code)
  );

// ============================================================================
// F1 Boundaries & Corners (5 tests)
// ============================================================================

test("T2-F1-01: Module filter whitelist accepts 'all' + 7 keys and rejects legacy/invalid module names", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });

  await withMockedParentCourseDb(
    { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
    async () => {
      await withMockedMaasAndFetch({}, async () => {
        for (const validMod of ["all", ...COURSE_MODULE_ORDER]) {
          const job = await serviceMod.createCourseRecommendationJob(scope, {
            childId: "c-24",
            requestId: `valid-${validMod}`,
            budgetMinutes: 5,
            module: validMod,
          });
          assert.equal(job.status, "pending");
        }
        for (const badMod of ["invalid", "three-domains", "", "MOVEMENT", "art-music", "sleep"]) {
          await assert.rejects(
            serviceMod.createCourseRecommendationJob(scope, {
              childId: "c-24",
              requestId: `bad-${badMod || "empty"}`,
              budgetMinutes: 5,
              module: badMod,
            }),
            statusCodeIs(400, "invalid_request"),
            `Module "${badMod}" must be rejected with 400 invalid_request`
          );
        }
      });
    }
  );
});

test("T2-F1-02: Child age filtering enforces exact boundary months (6, 7, 12, 13, 24, 25, 36, 37)", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");

  await withMockedParentCourseDb({}, async () => {
    for (const months of [6, 7, 12, 13, 24, 25, 36, 37]) {
      const scope = await makeSyntheticParentScope({
        children: [{ id: `child-${months}m`, months }],
      });
      const res = await serviceMod.getParentCourses(scope, `child-${months}m`);
      assert.equal(res.ageMonths, months);
      for (const course of res.courses) {
        assert.ok(
          months >= course.minAgeMonths && months <= course.maxAgeMonths,
          `Course ${course.id} [${course.minAgeMonths}, ${course.maxAgeMonths}] leaked for ${months}m`
        );
      }
      if (months === 37) {
        assert.equal(res.courses.length, 0, "37-month child must receive 0 0-36m courses");
      }
    }
  });
});

test("T2-F1-03: Unknown courseId and out-of-age-range courseId fail with 404 / 403 without writing events", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-3m", months: 3 }] });

  const olderCourse = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths >= 12);
  assert.ok(olderCourse, "Need at least one course with minAgeMonths >= 12 for boundary test");

  await withMockedParentCourseDb({}, async (state) => {
    await assert.rejects(
      serviceMod.saveCourseLearning(scope, "nonexistent-course-id", {
        childId: "c-3m",
        requestId: "req-missing",
        type: "opened",
      }),
      statusCodeIs(404, "not_found")
    );
    await assert.rejects(
      serviceMod.saveCourseLearning(scope, olderCourse.id, {
        childId: "c-3m",
        requestId: "req-age-mismatch",
        type: "opened",
      }),
      statusCodeIs(403, "forbidden_scope")
    );
    assert.equal(state.events.length, 0);
  });
});

test("T2-F1-04: Non-recommendable or video-optional micro-lessons never crash loadCourseCatalog or videoMetadataIsFresh", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();

  await withMockedParentCourseDb({}, async () => {
    const loaded = await serviceMod.loadCourseCatalog();
    assert.equal(loaded.length, catalogMod.CARE_COURSES.length);
    for (const course of loaded) {
      const fresh = serviceMod.videoMetadataIsFresh(course);
      assert.equal(typeof fresh, "boolean");
      if (course.recommendable === false) {
        assert.equal(
          fresh,
          false,
          `Non-recommendable course ${course.id} must not report fresh recommendable video metadata`
        );
      }
    }
  });
});

test("T2-F1-05: saveCourseLearning validates note length (500 vs 501), quiz answer bounds, practice boolean, and feedback enum", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24m", months: 24 }] });
  const targetCourse = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths <= 24 && c.maxAgeMonths >= 24);
  assert.ok(targetCourse);

  await withMockedParentCourseDb({}, async () => {
    const ok500 = await serviceMod.saveCourseLearning(scope, targetCourse.id, {
      childId: "c-24m",
      requestId: "req-note-500",
      type: "practice",
      completed: true,
      note: "字".repeat(500),
    });
    assert.equal(ok500.event.note.length, 500);

    await assert.rejects(
      serviceMod.saveCourseLearning(scope, targetCourse.id, {
        childId: "c-24m",
        requestId: "req-note-501",
        type: "practice",
        completed: true,
        note: "字".repeat(501),
      }),
      statusCodeIs(400, "invalid_request")
    );

    for (const badAnswer of [-1, targetCourse.question.choices.length, 1.5, "0", null]) {
      await assert.rejects(
        serviceMod.saveCourseLearning(scope, targetCourse.id, {
          childId: "c-24m",
          requestId: `req-ans-${String(badAnswer)}`,
          type: "answer",
          answer: badAnswer,
        }),
        statusCodeIs(400, "invalid_request")
      );
    }

    await assert.rejects(
      serviceMod.saveCourseLearning(scope, targetCourse.id, {
        childId: "c-24m",
        requestId: "req-practice-str",
        type: "practice",
        completed: "true",
      }),
      statusCodeIs(400, "invalid_request")
    );

    await assert.rejects(
      serviceMod.saveCourseLearning(scope, targetCourse.id, {
        childId: "c-24m",
        requestId: "req-bad-fb",
        type: "feedback",
        feedback: "amazing",
      }),
      statusCodeIs(400, "invalid_request")
    );
  });
});

// ============================================================================
// F2 Boundaries & Corners (5 tests)
// ============================================================================

test("T2-F2-01: courseAgeMonths enforces Taipei midnight boundary, leap day, and rejects malformed/future dates", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  assert.equal(serviceMod.courseAgeMonths("2025-11-01", new Date("2026-10-31T15:59:59Z")), 11);
  assert.equal(serviceMod.courseAgeMonths("2025-11-01", new Date("2026-10-31T16:00:00Z")), 12);
  assert.equal(serviceMod.courseAgeMonths("2024-02-29", new Date("2025-03-01T00:00:00Z")), 12);

  for (const invalid of ["2099-01-01", "2025-02-29", "2025-02-30", "2025-1-1", "", "invalid"]) {
    assert.equal(serviceMod.courseAgeMonths(invalid, new Date("2026-11-01T00:00:00Z")), null);
  }
});

test("T2-F2-02: Future or invalid birthDate blocks learning writes and recommendations with 400 and disables canSave", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({
    children: [{ id: "c-future", birthDate: "2099-12-31" }],
  });

  await withMockedParentCourseDb({}, async () => {
    const res = await serviceMod.getParentCourses(scope, "c-future");
    assert.equal(res.ageMonths, null);
    assert.equal(res.canSave, false);
    assert.ok(res.ageWarning && res.ageWarning.length > 0);
    assert.equal(res.courses.length, 0);

    await assert.rejects(
      serviceMod.saveCourseLearning(scope, catalogMod.CARE_COURSES[0].id, {
        childId: "c-future",
        requestId: "req-future-1",
        type: "opened",
      }),
      statusCodeIs(400, "invalid_request")
    );

    await assert.rejects(
      serviceMod.createCourseRecommendationJob(scope, {
        childId: "c-future",
        requestId: "req-future-2",
        budgetMinutes: 10,
        module: "all",
      }),
      statusCodeIs(400, "invalid_request")
    );
  });
});

test("T2-F2-03: Control characters and oversized tokens in childId/requestId/jobId are rejected with 400", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-ok", months: 18 }] });

  await withMockedParentCourseDb({}, async () => {
    for (const badToken of ["", "   ", "bad\u0000id", "bad\nid", "x".repeat(121)]) {
      await assert.rejects(
        serviceMod.saveCourseLearning(scope, catalogMod.CARE_COURSES[0].id, {
          childId: "c-ok",
          requestId: badToken,
          type: "opened",
        }),
        statusCodeIs(400, "invalid_request")
      );
    }
    await assert.rejects(
      serviceMod.getCourseRecommendationJob(scope, "bad\u0007job"),
      statusCodeIs(400, "invalid_request")
    );
  });
});

test("T2-F2-04: SEVEN_DOMAIN_CURRICULUM implementation rules maintain exact cardinalities", async () => {
  const { curriculum } = await loadCurriculumData();
  assert.equal(curriculum.dimensions.length, 7);
  const rules = curriculum.implementationRules;
  assert.ok(rules && typeof rules === "object", "SEVEN_DOMAIN_CURRICULUM.implementationRules must exist");
  const stages = rules.ageStages ?? rules.ageStageRule?.stages;
  const ratios = rules.teacherRatios ?? rules.teacherRatioAndGrowthRecord?.ratios;
  assert.equal(rules.principles?.length, IMPLEMENTATION_RULES.principles.length);
  assert.equal(stages?.length, IMPLEMENTATION_RULES.ageStages.length);
  assert.equal(rules.prohibitions?.length, IMPLEMENTATION_RULES.prohibitions.length);
  assert.equal(ratios?.length, IMPLEMENTATION_RULES.teacherRatios.length);
});

test("T2-F2-05: Foreign child (same snapshot) and unknown child (out-of-snapshot) are strictly denied", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({
    userId: "parent-a",
    children: [
      { id: "own-child", months: 18, parentUserId: "parent-a" },
      { id: "foreign-child", months: 18, parentUserId: "parent-b" },
    ],
  });

  await withMockedParentCourseDb({}, async () => {
    await assert.rejects(serviceMod.getParentCourses(scope, "foreign-child"), statusCodeIs(404));
    await assert.rejects(serviceMod.getParentCourses(scope, "unknown-child"), statusCodeIs(404));
    await assert.rejects(
      serviceMod.saveCourseLearning(scope, catalogMod.CARE_COURSES[0].id, {
        childId: "foreign-child",
        requestId: "req-foreign",
        type: "opened",
      }),
      statusCodeIs(404)
    );
  });
});

// ============================================================================
// F3 Boundaries & Corners (5 tests)
// ============================================================================

test("T2-F3-01: Teacher and Director roles calling parentCourseScope are denied with 403 and 七元课程 copy", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";

  try {
    for (const accountId of ["u-teacher", "u-admin"]) {
      const req = new Request("http://127.0.0.1:3000/api/parent/courses", {
        headers: { "x-demo-account-id": accountId },
      });
      await assert.rejects(
        serviceMod.parentCourseScope(req),
        (err) =>
          err &&
          err.status === 403 &&
          err.code === "forbidden_scope" &&
          String(err.message).includes("七元课程") &&
          !String(err.message).includes("三元课程"),
        `Account ${accountId} error message must be upgraded to 七元课程`
      );
    }
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test("T2-F3-02: Demo parent can read getParentCourses (canSave=false) and is rejected 403 on writes", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const demoScope = await makeSyntheticParentScope({
    accountKind: "demo",
    children: [{ id: "demo-c4", months: 25 }],
  });

  await withMockedParentCourseDb({}, async () => {
    const res = await serviceMod.getParentCourses(demoScope, "demo-c4");
    assert.equal(res.canSave, false);
    assert.ok(res.courses.length >= 1);

    await assert.rejects(
      serviceMod.saveCourseLearning(demoScope, catalogMod.CARE_COURSES[0].id, {
        childId: "demo-c4",
        requestId: "demo-write",
        type: "opened",
      }),
      statusCodeIs(403, "forbidden_scope")
    );
    await assert.rejects(
      serviceMod.createCourseRecommendationJob(demoScope, {
        childId: "demo-c4",
        requestId: "demo-rec",
        budgetMinutes: 10,
        module: "all",
      }),
      statusCodeIs(403, "forbidden_scope")
    );
  });
});

test("T2-F3-03: Demo header x-demo-account-id is blocked when NODE_ENV=production", async () => {
  const sessionMod = await requireModule("@/lib/server/session");
  const prevEnv = process.env.NODE_ENV;
  const prevAllow = process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;
  process.env.NODE_ENV = "production";
  delete process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;

  try {
    const req = new Request("http://127.0.0.1:3000/api/parent/courses", {
      headers: { "x-demo-account-id": "u-parent" },
    });
    await assert.rejects(sessionMod.requireSession(req), statusCodeIs(401, "unauthorized"));
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevAllow !== undefined) process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER = prevAllow;
  }
});

test("T2-F3-04: Cross-repo audit confirms zero stale top-level 三元课程 labels across nav, UI, service, and docs", async () => {
  const filesToAudit = [
    "lib/navigation/primary-nav.ts",
    "components/Navbar.tsx",
    "app/parent/courses/page.tsx",
    "lib/server/parent-course-service.ts",
    "docs/parent-courses.md",
  ];
  for (const relPath of filesToAudit) {
    const content = await readRepoText(relPath);
    const hits = findStaleThreeDomainUsages(content);
    assert.deepEqual(hits, [], `Stale 三元课程 usages in ${relPath}: ${hits.join("; ")}`);
  }
});

test("T2-F3-05: parentCourseScope rejects unauthorized demo header in production with 401 unauthorized", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const prevEnv = process.env.NODE_ENV;
  const prevAllow = process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;
  process.env.NODE_ENV = "production";
  delete process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER;
  try {
    const req = new Request("http://127.0.0.1:3000/api/parent/courses", {
      headers: { "x-demo-account-id": "u-parent" },
    });
    await assert.rejects(serviceMod.parentCourseScope(req), statusCodeIs(401, "unauthorized"));
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    if (prevAllow !== undefined) process.env.ONLINE_SMOKE_ALLOW_DEMO_HEADER = prevAllow;
  }
});

// ============================================================================
// F4 Boundaries & Corners (6 tests)
// ============================================================================

test("T2-F4-01: safeExternalUrl rejects XSS schemes, control chars, credentials, spaces, and U+2011 hyphens", async () => {
  const { catalogMod } = await loadCurriculumData();
  const badInputs = [
    "",
    "   ",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "https://user:pass@pz.harvard.edu/projects/multiple-intelligence-schools",
    "https://pz.harvard.edu/projects/multiple\u0020\u2011intelligence\u2011schools",
    "https://pz.harvard.edu/projects/multiple\u2011intelligence-schools",
    "https://pz.harvard.edu/projects/multiple\u200b-intelligence-schools",
    "https://www.nhc.gov.cn/fys/\u00adtest.shtml",
    "https://pz.harvard.edu/projects/multiple\u200d-intelligence-schools",
    "https://pz.harvard.edu/projects/multiple\u202e-intelligence-schools",
    "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990\n",
  ];
  for (const bad of badInputs) {
    assert.equal(catalogMod.safeExternalUrl(bad), null, `safeExternalUrl must reject ${JSON.stringify(bad)}`);
  }
});

test("T2-F4-02: safeExternalUrl rejects untrusted hosts and spoofed subdomains", async () => {
  const { catalogMod } = await loadCurriculumData();
  const badHosts = [
    "https://evil.test/projects/multiple-intelligence-schools",
    "https://pz.harvard.edu.evil.test/projects/multiple-intelligence-schools",
    "https://nhc.gov.cn.attacker.example/fys/123.shtml",
    "https://higher.smartedu.cn.phishing.org/h5/course/6a2b271886debac74e23a990",
    "http://pz.harvard.edu/projects/multiple-intelligence-schools",
  ];
  for (const bad of badHosts) {
    assert.equal(catalogMod.safeExternalUrl(bad), null, `safeExternalUrl must reject untrusted host: ${bad}`);
  }
});

test("T2-F4-03: safeBilibiliUrl enforces canonical HTTPS BV URLs and rejects malformed/spoofed variants", async () => {
  const { catalogMod } = await loadCurriculumData();
  const badBili = [
    "http://www.bilibili.com/video/BV13X4y1u7VE/",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=0",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=-1",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=10000",
    "https://www.bilibili.com/video/BVshort/",
    "https://www.bilibili.com:8443/video/BV13X4y1u7VE/",
    "https://user@www.bilibili.com/video/BV13X4y1u7VE/",
    "https://www.bilibili.com.evil.test/video/BV13X4y1u7VE/",
    "https://www.bilibili.com/video/BV13X4\u200b1u7VE/",
    "https://www.bilibili.com/video/BV13X4\u00ad1u7VE/",
    "https://www.bilibili.com/video/BV13X4\u202e1u7VE/",
    "https://b23.tv/lcOeBAT",
  ];
  for (const bad of badBili) {
    assert.equal(catalogMod.safeBilibiliUrl(bad), null, `safeBilibiliUrl must reject ${bad}`);
  }
});

test("T2-F4-04: sanitizeExternalUrl & safeExternalUrl normalize Harvard PZ and preserve all canonical links", async () => {
  const { catalogMod } = await loadCurriculumData();
  assert.equal(typeof catalogMod.sanitizeExternalUrl, "function", "sanitizeExternalUrl must be exported");
  const brokenHarvardPz = "https://pz.harvard.edu/projects/multiple \u200b\u00ad\u2011intelligence\u2011schools\u202e";
  assert.equal(
    catalogMod.sanitizeExternalUrl(brokenHarvardPz),
    HARVARD_PZ_CANONICAL_URL,
    "sanitizeExternalUrl must strip space, invisible Unicode chars, and U+2011 non-breaking hyphens on Harvard PZ URL"
  );
  assert.equal(catalogMod.safeExternalUrl(HARVARD_PZ_CANONICAL_URL), HARVARD_PZ_CANONICAL_URL);
  for (const url of ALL_CANONICAL_EXTERNAL_URLS) {
    const res = catalogMod.safeExternalUrl(url);
    assert.ok(res, `Expected canonical URL to pass safeExternalUrl: ${url}`);
    assertNoBrokenUrlChars(res);
  }
});

test("T2-F4-05: loadCourseCatalog discards poisoned DB catalog overrides with unsafe URLs", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const firstCourse = catalogMod.CARE_COURSES[0];
  const poisonedRows = [
    {
      course_id: firstCourse.id,
      catalog_version: catalogMod.COURSE_CATALOG_VERSION,
      course_json: JSON.stringify({
        ...firstCourse,
        video: {
          ...firstCourse.video,
          url: "https://www.bilibili.com.evil.test/video/BV13X4y1u7VE/?p=0",
          title: "Poisoned Video",
        },
      }),
    },
  ];

  await withMockedParentCourseDb({ catalog: poisonedRows }, async () => {
    const loaded = await serviceMod.loadCourseCatalog();
    const loadedFirst = loaded.find((c) => c.id === firstCourse.id);
    assert.ok(loadedFirst);
    assert.notEqual(loadedFirst.video?.title, "Poisoned Video");
    if (loadedFirst.video?.url) {
      assert.ok(catalogMod.safeBilibiliUrl(loadedFirst.video.url));
    }
  });
});

test("T2-F4-06: Section 10 references [1]-[7] all have clean URLs and unified access date 2026年11月11日", async () => {
  const { curriculum, catalogMod } = await loadCurriculumData();
  const refs = curriculum.references ?? curriculum.referencesSection?.references;
  assert.ok(Array.isArray(refs) && refs.length === 7, "Must export 7 Section 10 references");
  for (const ref of refs) {
    const url = ref.url;
    assertNoBrokenUrlChars(url, `Reference URL ${ref.id || ref.number || ref.label}`);
    assert.ok(catalogMod.safeExternalUrl(url), `Reference URL must pass safeExternalUrl: ${url}`);
  }
  for (const expected of SECTION_TEN_REFERENCES) {
    assert.ok(refs.some((r) => r.url === expected.url), `Missing Section 10 URL ${expected.url}`);
  }
  assert.ok(JSON.stringify(curriculum).includes(UNIFIED_ACCESS_DATE));
});

test("T2-F4-07: extractAllStringUrls + assertNoBrokenUrlChars catches mid-sentence space + U+2011 broken URLs without over-capturing prose dashes", () => {
  const brokenMidSentence = "参考资料 https://pz.harvard.edu/projects/multiple \u2011intelligence\u2011schools";
  const urls = extractAllStringUrls(brokenMidSentence);
  assert.deepEqual(urls, ["https://pz.harvard.edu/projects/multiple \u2011intelligence\u2011schools"]);
  assert.throws(() => assertNoBrokenUrlChars(urls[0], "Mid-sentence broken URL"), /whitespace|non-ASCII hyphen/u);

  const proseDash = "详见 https://pz.harvard.edu/projects/multiple-intelligence-schools - 说明文本";
  const proseUrls = extractAllStringUrls(proseDash);
  assert.deepEqual(proseUrls, [HARVARD_PZ_CANONICAL_URL]);
  assertNoBrokenUrlChars(proseUrls[0], "Clean URL followed by prose dash");
});

// ============================================================================
// F5 Boundaries & Corners (7 tests)
// ============================================================================

test("T2-F5-01: Budget boundaries allow 5/10/20 min exact matches and reject 0/-5/15 and +1s excess", async () => {
  const optimizerMod = await requireModule("@/lib/courses/optimizer");
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });

  assert.equal(
    optimizerMod.evaluateCombination(
      {
        candidates: [
          { id: "exact-300", durationSeconds: 300, goals: ["g1"], purpose: "explain", relevance: 0.9, complementarity: 0.8, preference: 0.5, eligible: true, duplicateGroup: "" },
        ],
        targetGoals: ["g1"],
        budgetSeconds: 300,
        preferenceAvailable: false,
        pairSimilarities: {},
      },
      ["exact-300"]
    )?.durationSeconds,
    300
  );
  assert.equal(
    optimizerMod.evaluateCombination(
      {
        candidates: [
          { id: "over-301", durationSeconds: 301, goals: ["g1"], purpose: "explain", relevance: 0.9, complementarity: 0.8, preference: 0.5, eligible: true, duplicateGroup: "" },
        ],
        targetGoals: ["g1"],
        budgetSeconds: 300,
        preferenceAvailable: false,
        pairSimilarities: {},
      },
      ["over-301"]
    ),
    null
  );

  await withMockedParentCourseDb(
    { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
    async () => {
      await withMockedMaasAndFetch({}, async () => {
        for (const badBudget of [0, -5, 15, 30, NaN]) {
          await assert.rejects(
            serviceMod.createCourseRecommendationJob(scope, {
              childId: "c-24",
              requestId: `bad-budget-${String(badBudget)}`,
              budgetMinutes: badBudget,
              module: "all",
            }),
            statusCodeIs(400, "invalid_request")
          );
        }
      });
    }
  );
});

test("T2-F5-02: Optimizer rejects eligible=false, durationSeconds<=0, and duplicateGroup collisions", async () => {
  const optimizerMod = await requireModule("@/lib/courses/optimizer");
  const optInput = {
    candidates: [
      { id: "ref-only", durationSeconds: 60, goals: ["g1"], purpose: "explain", relevance: 1, complementarity: 1, preference: 1, eligible: false, duplicateGroup: "" },
      { id: "zero-dur", durationSeconds: 0, goals: ["g1"], purpose: "explain", relevance: 1, complementarity: 1, preference: 1, eligible: true, duplicateGroup: "" },
      { id: "dup-1", durationSeconds: 60, goals: ["g1"], purpose: "explain", relevance: 0.8, complementarity: 0.7, preference: 0.5, eligible: true, duplicateGroup: "same-bv" },
      { id: "dup-2", durationSeconds: 60, goals: ["g2"], purpose: "practice", relevance: 0.8, complementarity: 0.7, preference: 0.5, eligible: true, duplicateGroup: "same-bv" },
    ],
    targetGoals: ["g1", "g2"],
    budgetSeconds: 600,
    preferenceAvailable: false,
    pairSimilarities: {},
  };
  assert.equal(optimizerMod.evaluateCombination(optInput, ["ref-only"]), null);
  assert.equal(optimizerMod.evaluateCombination(optInput, ["zero-dur"]), null);
  assert.equal(optimizerMod.evaluateCombination(optInput, ["dup-1", "dup-2"]), null);
  const res = optimizerMod.optimizeRecommendations(optInput);
  assert.ok(!res.ids.includes("ref-only") && !res.ids.includes("zero-dur") && res.ids.length <= 1);
});

test("T2-F5-03: Optimizer enforces 20-candidate cap boundary cleanly", async () => {
  const optimizerMod = await requireModule("@/lib/courses/optimizer");
  const mk = (i) => ({
    id: `c-${i}`,
    durationSeconds: 30,
    goals: ["g1"],
    purpose: "explain",
    relevance: 0.7,
    complementarity: 0.7,
    preference: 0.5,
    eligible: true,
    duplicateGroup: `g-${i}`,
  });
  const ok20 = optimizerMod.optimizeRecommendations({
    candidates: Array.from({ length: 20 }, (_, i) => mk(i)),
    targetGoals: ["g1"],
    budgetSeconds: 300,
    preferenceAvailable: false,
    pairSimilarities: {},
  });
  assert.equal(ok20.evaluatedCombinations, 1350);
  assert.throws(
    () =>
      optimizerMod.optimizeRecommendations({
        candidates: Array.from({ length: 21 }, (_, i) => mk(i)),
        targetGoals: ["g1"],
        budgetSeconds: 300,
        preferenceAvailable: false,
        pairSimilarities: {},
      }),
    /Invalid recommendation input/
  );
});

test("T2-F5-04: Six excluded reference-only videos never appear as recommendable course.video or curriculum videos", async () => {
  const { curriculum, catalogMod } = await loadCurriculumData();
  const recommendable = catalogMod.CARE_COURSES.filter((c) => c.recommendable === true);
  for (const c of recommendable) {
    const videoUrl = c.video?.url ?? "";
    for (const tok of EXCLUDED_VIDEO_TOKENS) {
      assert.ok(
        !videoUrl.includes(tok),
        `Recommendable course ${c.id} video.url (${videoUrl}) must never reference excluded video ${tok}`
      );
    }
    for (const refVid of c.referenceVideos ?? []) {
      assert.equal(refVid.recommendable, false, `Reference video ${refVid.bvid} on ${c.id} must have recommendable: false`);
    }
  }
  for (const dim of curriculum.dimensions ?? []) {
    for (const v of dim.videoLinks ?? []) {
      const combined = `${v.shortUrl ?? ""} ${v.canonicalUrl ?? ""} ${v.bvid ?? ""}`;
      if (EXCLUDED_VIDEO_TOKENS.some((tok) => combined.includes(tok))) {
        assert.equal(
          v.recommendable,
          false,
          `Curriculum video ${v.bvid || v.shortUrl} in ${dim.title ?? dim.module} must have recommendable: false`
        );
      }
    }
  }
});

test("T2-F5-05: videoMetadataIsFresh enforces 24h TTL, positive duration, and canonical URL", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const baseCourse = catalogMod.CARE_COURSES.find((c) => c.recommendable === true && c.video);
  assert.ok(baseCourse);
  const verifiedAt = "2026-12-06T00:00:00.000Z";
  const stamp = Date.parse(verifiedAt);
  const freshCourse = { ...baseCourse, video: { ...baseCourse.video, verifiedAt, verificationStatus: "verified", durationSeconds: 90 } };

  assert.equal(serviceMod.videoMetadataIsFresh(freshCourse, stamp + 24 * 3600 * 1000 - 1), true);
  assert.equal(serviceMod.videoMetadataIsFresh(freshCourse, stamp + 24 * 3600 * 1000), false);
  assert.equal(serviceMod.videoMetadataIsFresh(freshCourse, stamp - 1), false);
  assert.equal(serviceMod.videoMetadataIsFresh({ ...freshCourse, video: { ...freshCourse.video, durationSeconds: 0 } }, stamp), false);
});

test("T2-F5-06: requestId enforces idempotent replay vs 409 conflict on learning events and recommendations", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });
  const course = catalogMod.CARE_COURSES.find((c) => c.minAgeMonths <= 24 && c.maxAgeMonths >= 24);
  assert.ok(course);

  await withMockedParentCourseDb(
    { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
    async () => {
      const first = await serviceMod.saveCourseLearning(scope, course.id, {
        childId: "c-24",
        requestId: "req-idem-1",
        type: "practice",
        completed: true,
        note: "观察记录",
      });
      const replay = await serviceMod.saveCourseLearning(scope, course.id, {
        note: "观察记录",
        completed: true,
        type: "practice",
        requestId: "req-idem-1",
        childId: "c-24",
      });
      assert.deepEqual(replay, first);
      await assert.rejects(
        serviceMod.saveCourseLearning(scope, course.id, {
          childId: "c-24",
          requestId: "req-idem-1",
          type: "practice",
          completed: false,
        }),
        statusCodeIs(409, "conflict")
      );

      await withMockedMaasAndFetch({}, async () => {
        const job1 = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-24",
          requestId: "job-idem-1",
          budgetMinutes: 10,
          module: "cognition",
        });
        const jobReplay = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-24",
          requestId: "job-idem-1",
          budgetMinutes: 10,
          module: "cognition",
        });
        assert.equal(jobReplay.jobId, job1.jobId);

        await assert.rejects(
          serviceMod.createCourseRecommendationJob(scope, {
            childId: "c-24",
            requestId: "job-idem-1",
            budgetMinutes: 20,
            module: "cognition",
          }),
          statusCodeIs(409, "conflict")
        );
      });
    }
  );
});

test("T2-F5-07: AI_SERVICE_UNAVAILABLE=1 returns 503 without creating job and failure status preserves unknown", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { MaasProviderError } = await requireModule("@/lib/providers/maas/maas-provider");
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });
  const prev = process.env.AI_SERVICE_UNAVAILABLE;
  process.env.AI_SERVICE_UNAVAILABLE = "1";

  try {
    await withMockedParentCourseDb(
      { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
      async (state) => {
        await assert.rejects(
          serviceMod.createCourseRecommendationJob(scope, {
            childId: "c-24",
            requestId: "req-unavail",
            budgetMinutes: 10,
            module: "all",
          }),
          statusCodeIs(503, "provider_unavailable")
        );
        assert.equal(state.jobs.length, 0);
      }
    );
  } finally {
    if (prev === undefined) delete process.env.AI_SERVICE_UNAVAILABLE;
    else process.env.AI_SERVICE_UNAVAILABLE = prev;
  }

  assert.equal(serviceMod.recommendationFailureStatus(new MaasProviderError("timeout", "request-timeout"), true), "unknown");
  assert.equal(serviceMod.recommendationFailureStatus(new MaasProviderError("timeout", "request-timeout"), false), "failed");
});

// ============================================================================
// F6 Boundaries & Corners (6 tests)
// ============================================================================

test("T2-F6-01: courseInputFingerprint differentiates v1 vs v2 catalog versions while ignoring object key order", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const k1 = serviceMod.courseInputFingerprint({ a: 1, b: 2, catalog: OLD_CATALOG_VERSION });
  const k1Reordered = serviceMod.courseInputFingerprint({ catalog: OLD_CATALOG_VERSION, b: 2, a: 1 });
  const k2 = serviceMod.courseInputFingerprint({ a: 1, b: 2, catalog: catalogMod.COURSE_CATALOG_VERSION });
  assert.equal(k1, k1Reordered);
  assert.notEqual(k1, k2);
});

test("T2-F6-02: v1 parent_course_catalog entries never leak into v2 catalog output or erase v1 rows", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const staleCatalogRow = {
    course_id: "psychology-peers",
    catalog_version: OLD_CATALOG_VERSION,
    course_json: JSON.stringify({
      id: "psychology-peers",
      version: "1",
      video: {
        url: "https://www.bilibili.com/video/BV1S1421d77j/",
        title: "Legacy V1 Video Title",
        author: "Old",
        durationSeconds: 134,
        discoveredAt: "2026-10-31T07:45:00.000Z",
        verifiedAt: "2026-10-31T07:57:08.000Z",
        verificationStatus: "verified",
        evidence: "v1",
      },
    }),
  };

  await withMockedParentCourseDb({ catalog: [staleCatalogRow] }, async (state) => {
    const courses = await serviceMod.loadCourseCatalog();
    const peers = courses.find((c) => c.id === "psychology-peers");
    assert.ok(peers && Number(peers.version) >= 2);
    assert.notEqual(peers.video?.title, "Legacy V1 Video Title");
    assert.equal(state.catalog.length, 1);
  });
});

test("T2-F6-03: Mixed v1 and v2 learning events remain ordered by event_sequence and non-destructive", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-24", months: 24 }] });
  const v2Course = catalogMod.CARE_COURSES.find((c) => c.id === "nutrition-signals") ?? catalogMod.CARE_COURSES[0];

  const v1Event = {
    event_id: "evt-v1-keep",
    event_sequence: 1,
    institution_id: scope.institutionId,
    user_id: scope.user.id,
    child_id: "c-24",
    request_id: "req-v1-keep",
    course_id: v2Course.id,
    course_version: "1",
    event_type: "practice",
    event_json: JSON.stringify({
      requestId: "req-v1-keep",
      courseId: v2Course.id,
      courseVersion: "1",
      type: "practice",
      completed: true,
    }),
    created_at: new Date("2026-11-01T00:00:00Z"),
  };

  await withMockedParentCourseDb({ events: [v1Event], nextEventSeq: 2 }, async (state) => {
    await serviceMod.saveCourseLearning(scope, v2Course.id, {
      childId: "c-24",
      requestId: "req-v2-new",
      type: "practice",
      completed: true,
    });
    const res = await serviceMod.getParentCourses(scope, "c-24");
    assert.equal(state.events.length, 2);
    assert.equal(res.learning.length, 2);
    assert.equal(res.learning[0].courseVersion, v2Course.version);
    assert.equal(res.learning[1].courseVersion, "1");
  });
});

test("T2-F6-04: Cross-parent isolation on getCourseRecommendationJob returns 404 while owner reads historical v1 job", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scopeA = await makeSyntheticParentScope({ userId: "parent-a", children: [{ id: "c-a", months: 20, parentUserId: "parent-a" }] });
  const scopeB = await makeSyntheticParentScope({ userId: "parent-b", children: [{ id: "c-b", months: 20, parentUserId: "parent-b" }] });

  const v1Job = {
    job_id: "job-v1-owner",
    institution_id: scopeA.institutionId,
    user_id: scopeA.user.id,
    child_id: "c-a",
    request_id: "req-v1-owner",
    cache_key: "b".repeat(64),
    status: "completed",
    input_json: JSON.stringify({ childId: "c-a", module: "all", budgetMinutes: 10 }),
    result_json: JSON.stringify({ courseIds: ["nutrition-signals"], reason: "old", goals: ["回应喂养"], score: { total: 0.8, coverage: 1, relevance: 0.8, complementarity: 0.7, preference: 0.5, redundancy: 0, durationSeconds: 101 }, algorithmVersion: "care-combination-v1", model: "glm", embeddingModel: "emb", embeddingDimension: 4, reused: false }),
    error_text: null,
    created_at: new Date(),
    updated_at: new Date(),
    expires_at: new Date(Date.now() + 86_400_000),
  };

  await withMockedParentCourseDb({ jobs: [v1Job] }, async () => {
    const owned = await serviceMod.getCourseRecommendationJob(scopeA, "job-v1-owner");
    assert.equal(owned.jobId, "job-v1-owner");
    await assert.rejects(
      serviceMod.getCourseRecommendationJob(scopeB, "job-v1-owner"),
      statusCodeIs(404, "not_found")
    );
  });
});

test("T2-F6-05: Running v2 recommendation rebuilds isolated v2 semantic cache without touching v1 cache or v1 events", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });
  const v1CacheRow = {
    cache_key: "c".repeat(64),
    model_identity: "old|emb",
    dimensions: 4,
    vectors_json: JSON.stringify([[1, 0, 0, 0]]),
    expires_at: new Date(Date.now() + 86_400_000),
  };
  const v1Event = {
    event_id: "evt-v1-preserve",
    event_sequence: 1,
    institution_id: scope.institutionId,
    user_id: scope.user.id,
    child_id: "c-25",
    request_id: "req-v1-preserve",
    course_id: "nutrition-signals",
    course_version: "1",
    event_type: "opened",
    event_json: JSON.stringify({ requestId: "req-v1-preserve", courseId: "nutrition-signals", courseVersion: "1", type: "opened" }),
    created_at: new Date(),
  };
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
      events: [v1Event],
      semanticCache: [v1CacheRow],
      nextEventSeq: 2,
    },
    async (state) => {
      await withMockedMaasAndFetch({}, async () => {
        const job = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-25",
          requestId: "req-v2-cache-isolation",
          budgetMinutes: 10,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, job.jobId);
        const completed = await serviceMod.getCourseRecommendationJob(scope, job.jobId);
        assert.equal(completed.status, "completed");
        assert.equal(state.events.length, 1, "v1 learning event must not be deleted");
        assert.ok(state.semanticCache.some((c) => c.cache_key === "c".repeat(64)), "v1 semantic cache row untouched");
        assert.ok(state.semanticCache.length >= 2, "New isolated v2 semantic cache row created");
      });
    }
  );
});

test("T2-F6-06: Stale running job (>5m) transitions to unknown on read and is never re-executed", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "c-25", months: 25 }] });
  const staleRunningJob = {
    job_id: "job-stale-running",
    institution_id: scope.institutionId,
    user_id: scope.user.id,
    child_id: "c-25",
    request_id: "req-stale-running",
    cache_key: "d".repeat(64),
    status: "running",
    input_json: JSON.stringify({ childId: "c-25", module: "all", budgetMinutes: 10 }),
    result_json: null,
    error_text: null,
    created_at: new Date(Date.now() - 10 * 60 * 1000),
    updated_at: new Date(Date.now() - 10 * 60 * 1000),
    expires_at: new Date(Date.now() + 86_400_000),
  };

  await withMockedParentCourseDb({ jobs: [staleRunningJob] }, async () => {
    await withMockedMaasAndFetch({}, async (fetchLog) => {
      const job = await serviceMod.getCourseRecommendationJob(scope, "job-stale-running");
      assert.equal(job.status, "unknown");
      await serviceMod.runCourseRecommendationJob(scope, "job-stale-running");
      assert.equal(fetchLog.length, 0, "Stale unknown job must never trigger upstream MaaS calls");
    });
  });
});

test("T2-F6-07: Adversarial whitespace-padded IDs, array coercion, corrupted event_json, and corrupted semantic cache are handled safely", async () => {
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
      events: [
        {
          event_id: "evt-ok",
          event_sequence: 2,
          institution_id: scope.institutionId,
          user_id: scope.user.id,
          child_id: "c-25",
          request_id: "req-ok",
          course_id: "nutrition-signals",
          course_version: "2",
          event_type: "opened",
          event_json: JSON.stringify({ requestId: "req-ok", courseId: "nutrition-signals", courseVersion: "2", type: "opened" }),
          created_at: new Date(),
        },
        {
          event_id: "evt-bad-json",
          event_sequence: 1,
          institution_id: scope.institutionId,
          user_id: scope.user.id,
          child_id: "c-25",
          request_id: "req-bad-json",
          course_id: "nutrition-signals",
          course_version: "2",
          event_type: "opened",
          event_json: "{corrupted",
          created_at: new Date(),
        },
      ],
      nextEventSeq: 3,
    },
    async (state) => {
      // G1 + G10: padded childId & corrupted event_json
      const learning = await serviceMod.listCourseLearning(scope, " c-25 ");
      assert.equal(learning.length, 1);
      assert.equal(learning[0].requestId, "req-ok");

      // G2: array coercion rejection
      await assert.rejects(
        serviceMod.saveCourseLearning(scope, "nutrition-signals", { childId: "c-25", requestId: "arr-1", type: ["opened"] }),
        statusCodeIs(400, "invalid_request")
      );
      await assert.rejects(
        serviceMod.saveCourseLearning(scope, "nutrition-signals", { childId: "c-25", requestId: "arr-2", type: "feedback", feedback: ["helpful"] }),
        statusCodeIs(400, "invalid_request")
      );

      await withMockedMaasAndFetch({}, async () => {
        await assert.rejects(
          serviceMod.createCourseRecommendationJob(scope, { childId: "c-25", requestId: "arr-3", budgetMinutes: [10], module: "all" }),
          statusCodeIs(400, "invalid_request")
        );

        const job1 = await serviceMod.createCourseRecommendationJob(scope, {
          childId: " c-25 ",
          requestId: "req-tier5-1",
          budgetMinutes: 10,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, ` ${job1.jobId} `);
        const done1 = await serviceMod.getCourseRecommendationJob(scope, ` ${job1.jobId} `);
        assert.equal(done1.status, "completed");

        // G3: poison cached semantic vectors + null previous.courseIds
        state.jobs[0].result_json = JSON.stringify({ algorithmVersion: "care-combination-v1", courseIds: null });
        const cacheRow = state.semanticCache[0];
        assert.ok(cacheRow);
        const origVectors = JSON.parse(cacheRow.vectors_json);
        cacheRow.vectors_json = JSON.stringify(origVectors.map(() => [0, 0, 0, 0]));

        const job2 = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "c-25",
          requestId: "req-tier5-2",
          budgetMinutes: 20,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, job2.jobId);
        const done2 = await serviceMod.getCourseRecommendationJob(scope, job2.jobId);
        assert.equal(done2.status, "completed");
      });
    }
  );
});
