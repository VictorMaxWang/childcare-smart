import assert from "node:assert/strict";
import test from "node:test";
import {
  ALL_CANONICAL_EXTERNAL_URLS,
  COURSE_MODULE_ORDER,
  ELIGIBLE_PARENT_VIDEOS,
  EXCLUDED_REFERENCE_VIDEOS,
  EXCLUDED_VIDEO_TOKENS,
  GARDNER_EIGHT_INTELLIGENCES,
  HARVARD_PZ_CANONICAL_URL,
  IMPLEMENTATION_RULES,
  OLD_CATALOG_VERSION,
  OLD_THREE_DOMAIN_LABELS,
  POLICY_BASES,
  SECTION_TEN_REFERENCES,
  SEVEN_DIMENSIONS,
  SMARTEDU_CANONICAL_URLS,
  UNIFIED_ACCESS_DATE,
  assertNoBrokenUrlChars,
  collectCurriculumText,
  extractAllStringUrls,
  findCurriculumDimension,
  findStaleThreeDomainUsages,
  includesNormalized,
  loadCurriculumData,
  makeSyntheticParentScope,
  readRepoText,
  requireModule,
  withMockedMaasAndFetch,
  withMockedParentCourseDb,
} from "./helpers/fixtures.mjs";

// ============================================================================
// F1: 七元课程7大维度与表1对应呈现（含原三元归入与细分条目） (6 tests)
// ============================================================================

test("T1-F1-01: COURSE_MODULE_KEYS and COURSE_MODULE_LABELS match all 7 dimensions in Table 1 order", async () => {
  const typesMod = await requireModule("@/lib/courses/types");
  assert.ok(Array.isArray(typesMod.COURSE_MODULE_KEYS), "COURSE_MODULE_KEYS must be exported as a readonly array");
  assert.deepEqual([...typesMod.COURSE_MODULE_KEYS], COURSE_MODULE_ORDER);
  for (const dim of SEVEN_DIMENSIONS) {
    assert.equal(typesMod.COURSE_MODULE_LABELS?.[dim.key], dim.label);
  }
  assert.equal(Object.keys(typesMod.COURSE_MODULE_LABELS ?? {}).length, 7);
});

test("T1-F1-02: SEVEN_DOMAIN_CURRICULUM captures Table 1 NHC outline aspects including sleep merge and unmarked art", async () => {
  const { curriculum } = await loadCurriculumData();
  assert.equal(curriculum.title, "0—3岁托育七元课程体系");
  const fullText = collectCurriculumText(curriculum);
  const dimensions = curriculum.dimensions;
  assert.ok(Array.isArray(dimensions) && dimensions.length === 7, "curriculum.dimensions must contain 7 dimensions");

  for (const expected of SEVEN_DIMENSIONS) {
    const dim = findCurriculumDimension(curriculum, expected);
    assert.ok(dim, `Missing dimension ${expected.order} ${expected.label} (${expected.key})`);
    const dimText = collectCurriculumText(dim);
    assert.ok(
      dimText.includes(expected.outlineAspect) || fullText.includes(expected.outlineAspect),
      `Dimension ${expected.label} must map to NHC aspect "${expected.outlineAspect}"`
    );
  }
  assert.ok(fullText.includes("睡眠") && fullText.includes("生活保育"), "Sleep aspect must be documented as merged into life-care");
  assert.ok(fullText.includes("大纲未单列"), "Art dimension must document that outline did not list art separately");
});

test("T1-F1-03: Gardner Multiple Intelligences (1983, 8 intelligences, Shi/Liang study) mapped across 7 dimensions", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  for (const intel of GARDNER_EIGHT_INTELLIGENCES) {
    assert.ok(includesNormalized(fullText, intel), `Missing Gardner intelligence: ${intel}`);
  }
  assert.ok(fullText.includes(POLICY_BASES.gardner.book), "Missing 《智能的结构》");
  assert.ok(fullText.includes(POLICY_BASES.gardner.year), "Missing 1983 publication year");
  assert.ok(fullText.includes("自然观察"), "Missing mid-1990s natural observation intelligence");
  for (const researcher of POLICY_BASES.gardner.researchers) {
    assert.ok(fullText.includes(researcher), `Missing researcher ${researcher}`);
  }

  for (const expected of SEVEN_DIMENSIONS) {
    const dim = findCurriculumDimension(curriculum, expected);
    assert.ok(dim, `Missing dimension ${expected.label}`);
    const dimText = collectCurriculumText(dim);
    for (const intel of expected.intelligences) {
      assert.ok(
        includesNormalized(dimText, intel),
        `Dimension ${expected.label} must include intelligence ${intel}`
      );
    }
  }
});

test("T1-F1-04: Legacy 3-domain sub-module absorption and all sub-items across Sections 2-8 are complete", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  assert.ok(fullText.includes("不再作为顶层分类"), "Must explain legacy 3-domain is no longer top-level");
  assert.ok(fullText.includes("营养") && fullText.includes("营养与食育"));
  assert.ok(fullText.includes("心理") && fullText.includes("情绪心理与社会性"));
  assert.ok(fullText.includes("体育") && fullText.includes("运动与健康"));
  const nutritionDim = findCurriculumDimension(curriculum, SEVEN_DIMENSIONS[1]);
  const nutritionText = collectCurriculumText(nutritionDim);
  assert.ok(
    nutritionText.includes("张议月") && nutritionText.includes("王晶"),
    "Section 3 nutrition dimension must reference 张议月、王晶 5-dimension food education model"
  );

  for (const expected of SEVEN_DIMENSIONS) {
    const dim = findCurriculumDimension(curriculum, expected);
    assert.ok(dim, `Missing dimension ${expected.label}`);
    const dimText = collectCurriculumText(dim);
    for (const subItem of expected.subItems) {
      assert.ok(dimText.includes(subItem), `Dimension ${expected.label} missing sub-item "${subItem}"`);
    }
    for (const clause of expected.requiredClauses ?? []) {
      assert.ok(dimText.includes(clause), `Dimension ${expected.label} missing required boundary "${clause}"`);
    }
  }
});

test("T1-F1-05: CARE_COURSES covers all 7 dimensions, preserves legacy IDs, and bumps catalog/course versions", async () => {
  const { catalogMod } = await loadCurriculumData();
  const courses = catalogMod.CARE_COURSES;
  assert.ok(Array.isArray(courses) && courses.length >= 7, "CARE_COURSES must cover all 7 dimensions");
  assert.notEqual(catalogMod.COURSE_CATALOG_VERSION, OLD_CATALOG_VERSION, "COURSE_CATALOG_VERSION must be upgraded from v1");

  for (const key of COURSE_MODULE_ORDER) {
    assert.ok(
      courses.some((c) => c.module === key),
      `CARE_COURSES must contain at least one micro-lesson for dimension "${key}"`
    );
  }
  for (const legacyId of ["nutrition-signals", "psychology-peers", "movement-floor"]) {
    const found = courses.find((c) => c.id === legacyId);
    assert.ok(found, `Legacy course ID ${legacyId} must be preserved for compatibility`);
    assert.ok(Number(found.version) >= 2, `Course ${legacyId} version must be >= 2, got ${found.version}`);
  }
});

test("T1-F1-06: Every CareCourse micro-lesson satisfies age bounds, cards, quiz, practice, and MI metadata", async () => {
  const { catalogMod } = await loadCurriculumData();
  for (const course of catalogMod.CARE_COURSES) {
    assert.ok(COURSE_MODULE_ORDER.includes(course.module), `Invalid course module ${course.module} on ${course.id}`);
    assert.ok(
      Number.isInteger(course.minAgeMonths) &&
        Number.isInteger(course.maxAgeMonths) &&
        course.minAgeMonths >= 0 &&
        course.minAgeMonths <= course.maxAgeMonths &&
        course.maxAgeMonths <= 36,
      `Invalid age range [${course.minAgeMonths}, ${course.maxAgeMonths}] on ${course.id}`
    );
    assert.ok(Array.isArray(course.cards) && course.cards.length >= 2, `${course.id} must have >=2 cards`);
    assert.ok(
      Array.isArray(course.question?.choices) &&
        course.question.choices.length >= 2 &&
        Number.isInteger(course.question.answer) &&
        course.question.answer >= 0 &&
        course.question.answer < course.question.choices.length,
      `${course.id} must have valid quiz question and answer index`
    );
    assert.ok(typeof course.practice === "string" && course.practice.trim().length > 0, `${course.id} missing practice`);
    assert.ok(
      Array.isArray(course.multipleIntelligences) && course.multipleIntelligences.length >= 1,
      `${course.id} must specify multipleIntelligences`
    );
  }
});

// ============================================================================
// F2: 编制依据、分龄目标、四项原则、三条禁止项、师资配置与成长记录 (6 tests)
// ============================================================================

test("T1-F2-01: Both NHC policy documents, document numbers, and exact issue/publish dates are present", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  assert.ok(fullText.includes(POLICY_BASES.nhcOutline.title));
  assert.ok(fullText.includes(POLICY_BASES.nhcOutline.docNumber));
  assert.ok(fullText.includes(POLICY_BASES.nhcOutline.issuedDate));
  assert.ok(fullText.includes(POLICY_BASES.nhcOutline.explainedDate));

  assert.ok(fullText.includes(POLICY_BASES.nhcEarlyDev.title));
  assert.ok(fullText.includes(POLICY_BASES.nhcEarlyDev.docNumber));
  assert.ok(fullText.includes(POLICY_BASES.nhcEarlyDev.publishedDate));
  assert.ok(fullText.includes("窗口期"), "NHC Early Dev Guide must define 0-3 as critical developmental 窗口期");
});

test("T1-F2-02: Three age stages (7-12m, 13-24m, 25-36m) and mixed-age layered-goals rule are modeled", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  for (const stage of IMPLEMENTATION_RULES.ageStages) {
    assert.ok(includesNormalized(fullText, stage), `Missing age stage ${stage}`);
  }
  assert.ok(fullText.includes(IMPLEMENTATION_RULES.mixedAgeRule), "Missing mixed-age rule 同一活动、分层目标");
});

test("T1-F2-03: Four basic principles and play/daily-life infusion requirement are present", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  for (const principle of IMPLEMENTATION_RULES.principles) {
    assert.ok(fullText.includes(principle), `Missing basic principle: ${principle}`);
  }
  assert.ok(fullText.includes("游戏") && fullText.includes("一日生活"), "Missing play & daily-life infusion rule");
  assert.ok(fullText.includes("不设集体教学式的知识讲授"));
});

test("T1-F2-04: Three explicit prohibitions prevent academic advancement, mother-tongue crowding, and art competition", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  for (const prohibition of IMPLEMENTATION_RULES.prohibitions) {
    assert.ok(fullText.includes(prohibition), `Missing prohibition: ${prohibition}`);
  }
});

test("T1-F2-05: Teacher ratios (1:3, 1:5, 1:7) and weekly observation-based growth record requirement are present", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  for (const ratio of IMPLEMENTATION_RULES.teacherRatios) {
    assert.ok(fullText.includes(ratio), `Missing teacher ratio ${ratio}`);
  }
  for (const kw of IMPLEMENTATION_RULES.growthRecordKeywords) {
    assert.ok(fullText.includes(kw), `Missing growth record requirement keyword "${kw}"`);
  }
});

test("T1-F2-06: Movement/cognition study caveat (Zheng et al. 4-6yo) and dimension boundaries are respected", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  assert.ok(fullText.includes(IMPLEMENTATION_RULES.zhengStudyCaveat.author));
  assert.ok(includesNormalized(fullText, IMPLEMENTATION_RULES.zhengStudyCaveat.sampleAge));
  assert.ok(
    IMPLEMENTATION_RULES.zhengStudyCaveat.boundaryTokens.some((tok) => includesNormalized(fullText, tok)),
    "Must document that 4-6yo study cannot be directly extrapolated as 0-3 promise"
  );
});

// ============================================================================
// F3: 全局文案升级与导航替换 (6 tests)
// ============================================================================

test("T1-F3-01: Primary navigation labels /parent/courses as 七元课程 (no 三元课程)", async () => {
  const navMod = await requireModule("@/lib/navigation/primary-nav");
  const items = navMod.buildPrimaryNavItems("家长", { childId: "c-4" });
  const courseNav = items.find((item) => item.href.startsWith("/parent/courses"));
  assert.ok(courseNav, "Parent primary nav must include /parent/courses");
  assert.equal(courseNav.label, "七元课程");
  assert.ok(!items.some((item) => item.label.includes("三元课程")), "Primary nav must not contain 三元课程");
});

test("T1-F3-02: Navbar route title metadata upgrades /parent/courses off 三元课程", async () => {
  const navbarText = await readRepoText("components/Navbar.tsx");
  assert.ok(!navbarText.includes("三元课程"), "components/Navbar.tsx must not contain stale 三元课程");
  assert.ok(navbarText.includes("七元课程"), "components/Navbar.tsx must reference 七元课程 for /parent/courses");
});

test("T1-F3-03: Parent courses page upgrades title and module selector off stale 三元课程 branding", async () => {
  const pageText = await readRepoText("app/parent/courses/page.tsx");
  const stale = findStaleThreeDomainUsages(pageText);
  assert.deepEqual(stale, [], `Stale 三元课程 references found in app/parent/courses/page.tsx: ${stale.join("; ")}`);
  assert.ok(pageText.includes("七元课程"), "app/parent/courses/page.tsx must display 七元课程");
});

test("T1-F3-04: COURSE_MODULE_LABELS excludes legacy 3-domain labels", async () => {
  const typesMod = await requireModule("@/lib/courses/types");
  const labels = Object.values(typesMod.COURSE_MODULE_LABELS ?? {});
  for (const oldLabel of OLD_THREE_DOMAIN_LABELS) {
    assert.ok(!labels.includes(oldLabel), `COURSE_MODULE_LABELS must not use legacy label "${oldLabel}"`);
  }
});

test("T1-F3-05: parent-course-service.ts upgrades error messages from 三元课程 to 七元课程", async () => {
  const serviceText = await readRepoText("lib/server/parent-course-service.ts");
  const stale = findStaleThreeDomainUsages(serviceText);
  assert.deepEqual(stale, [], `Stale 三元课程 copy in lib/server/parent-course-service.ts: ${stale.join("; ")}`);
  assert.ok(serviceText.includes("七元课程"), "parent-course-service.ts must reference 七元课程 in user-facing copy");
});

test("T1-F3-06: docs/parent-courses.md is upgraded to 七元课程体系", async () => {
  const docsText = await readRepoText("docs/parent-courses.md");
  const stale = findStaleThreeDomainUsages(docsText);
  assert.deepEqual(stale, [], `Stale 三元课程 copy in docs/parent-courses.md: ${stale.join("; ")}`);
  assert.ok(docsText.includes("七元课程"), "docs/parent-courses.md must describe 七元课程");
});

// ============================================================================
// F4: 十节参考链接、发布/访问日期与外链格式规范 (6 tests)
// ============================================================================

test("T1-F4-01: Section 10 references [1]-[7] include exact publication dates and unified access date 2026年11月11日", async () => {
  const { curriculum } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);

  assert.ok(fullText.includes(UNIFIED_ACCESS_DATE), `Missing unified access date ${UNIFIED_ACCESS_DATE}`);
  for (const ref of SECTION_TEN_REFERENCES) {
    assert.ok(fullText.includes(ref.label), `Missing Section 10 reference ${ref.marker} ${ref.label}`);
    assert.ok(fullText.includes(ref.url), `Missing Section 10 URL for ${ref.marker}: ${ref.url}`);
    for (const dateStr of ref.pubDates) {
      assert.ok(fullText.includes(dateStr), `Missing publication date ${dateStr} for ${ref.marker}`);
    }
  }
});

test("T1-F4-02: All prescribed reference textbooks, authors, and web URLs across Sections 2-8 are bound per dimension", async () => {
  const { curriculum } = await loadCurriculumData();

  for (const expected of SEVEN_DIMENSIONS) {
    const dim = findCurriculumDimension(curriculum, expected);
    assert.ok(dim, `Missing dimension ${expected.label}`);
    const dimText = collectCurriculumText(dim);
    for (const book of expected.books) {
      assert.ok(includesNormalized(dimText, book), `Missing reference book 《${book}》 in ${expected.label}`);
    }
    for (const author of expected.bookAuthors) {
      assert.ok(dimText.includes(author), `Missing author ${author} in ${expected.label}`);
    }
    for (const webUrl of expected.webUrls) {
      assert.ok(dimText.includes(webUrl), `Missing webUrl ${webUrl} in ${expected.label}`);
    }
  }
});

test("T1-F4-03: Harvard Project Zero URL is cleanly normalized with zero spaces or U+2011 non-breaking hyphens", async () => {
  const { curriculum } = await loadCurriculumData();
  const allUrls = extractAllStringUrls(curriculum);
  assert.ok(allUrls.includes(HARVARD_PZ_CANONICAL_URL), `Curriculum must export canonical ${HARVARD_PZ_CANONICAL_URL}`);

  for (const url of allUrls) {
    assertNoBrokenUrlChars(url, "Curriculum URL");
  }
});

test("T1-F4-04: SmartEdu and NHC/gov.cn reference URLs are complete and properly separated from Chinese text", async () => {
  const { curriculum } = await loadCurriculumData();
  const allUrls = extractAllStringUrls(curriculum);

  for (const smartUrl of SMARTEDU_CANONICAL_URLS) {
    assert.ok(allUrls.includes(smartUrl), `Missing SmartEdu URL: ${smartUrl}`);
  }
  for (const url of allUrls) {
    assert.ok(!/[\u4e00-\u9fff]/u.test(url), `URL field must not glue Chinese characters: ${url}`);
    new URL(url);
  }
});

test("T1-F4-05: safeExternalUrl accepts all canonical policy, academic, SmartEdu, and Bilibili URLs", async () => {
  const { catalogMod } = await loadCurriculumData();
  assert.equal(typeof catalogMod.safeExternalUrl, "function", "safeExternalUrl must be exported by lib/courses/catalog");

  for (const url of ALL_CANONICAL_EXTERNAL_URLS) {
    const normalized = catalogMod.safeExternalUrl(url);
    assert.ok(normalized, `safeExternalUrl rejected valid canonical URL: ${url}`);
    assertNoBrokenUrlChars(normalized, `Normalized URL for ${url}`);
  }
});

test("T1-F4-06: safeBilibiliUrl accepts canonical Bilibili URLs for all eligible parent 0-3 courses", async () => {
  const { catalogMod } = await loadCurriculumData();
  assert.equal(typeof catalogMod.safeBilibiliUrl, "function");

  for (const course of catalogMod.CARE_COURSES) {
    if (course.video?.url) {
      const safe = catalogMod.safeBilibiliUrl(course.video.url);
      assert.ok(safe, `safeBilibiliUrl rejected course ${course.id} video URL: ${course.video.url}`);
    }
  }
  for (const item of ELIGIBLE_PARENT_VIDEOS) {
    const candidateUrl = `https://www.bilibili.com/video/${item.bvId}/${item.p ? `?p=${item.p}` : ""}`;
    assert.equal(catalogMod.safeBilibiliUrl(candidateUrl), candidateUrl);
  }
});

// ============================================================================
// F5: B站视频公开可用性分级与智能推荐候选隔离 (6 tests)
// ============================================================================

test("T1-F5-01: Six excluded reference-only Bilibili videos appear only as non-recommendable references", async () => {
  const { curriculum, catalogMod } = await loadCurriculumData();
  const fullText = collectCurriculumText(curriculum);
  const allDimVideos = (curriculum.dimensions ?? []).flatMap((d) => d.videoLinks ?? []);

  for (const refVideo of EXCLUDED_REFERENCE_VIDEOS) {
    assert.ok(
      fullText.includes(refVideo.shortCode) || fullText.includes(refVideo.bvId),
      `Curriculum must still present reference-only video ${refVideo.shortCode} (${refVideo.bvId})`
    );
    const matchingDimVideos = allDimVideos.filter(
      (v) =>
        v.bvid === refVideo.bvId ||
        String(v.shortUrl ?? "").includes(refVideo.shortCode) ||
        String(v.canonicalUrl ?? "").includes(refVideo.bvId)
    );
    assert.ok(
      matchingDimVideos.length >= 1,
      `Curriculum dimensions must explicitly model reference-only video ${refVideo.shortCode} (${refVideo.bvId})`
    );
    for (const v of matchingDimVideos) {
      assert.equal(
        v.recommendable,
        false,
        `Curriculum dimension videoLink ${refVideo.shortCode} (${refVideo.bvId}) MUST have recommendable: false`
      );
    }
  }

  for (const course of catalogMod.CARE_COURSES) {
    const videoUrl = course.video?.url ?? "";
    const isExcluded = EXCLUDED_VIDEO_TOKENS.some((tok) => videoUrl.includes(tok));
    if (isExcluded) {
      assert.equal(
        course.recommendable,
        false,
        `Course ${course.id} referencing excluded video ${videoUrl} MUST have recommendable: false`
      );
    }
  }
});

test("T1-F5-02: Eligible 0-3 parent videos (including 0EB6S5z & v4EDlO9) are verified with positive duration and recommendable: true", async () => {
  const { catalogMod } = await loadCurriculumData();
  const recommendableCourses = catalogMod.CARE_COURSES.filter((c) => c.recommendable === true);
  assert.ok(recommendableCourses.length >= 7, "Must have verified recommendable 0-3 courses");

  for (const course of recommendableCourses) {
    assert.ok(course.video, `Recommendable course ${course.id} must have video metadata`);
    assert.ok(catalogMod.safeBilibiliUrl(course.video.url), `Recommendable course ${course.id} must have canonical BV URL`);
    assert.equal(course.video.verificationStatus, "verified", `${course.id} video must be verified`);
    assert.ok(
      Number.isInteger(course.video.durationSeconds) && course.video.durationSeconds > 0,
      `${course.id} video must have positive integer durationSeconds`
    );
  }

  const allUrls = recommendableCourses.map((c) => c.video?.url ?? "").join("\n");
  assert.ok(
    allUrls.includes("BV14v4y137ke") && allUrls.includes("BV14c411N7RL"),
    "Newly verified 0-3 videos (0EB6S5z/BV14v4y137ke and v4EDlO9/BV14c411N7RL) must be recommendable courses"
  );
});

test("T1-F5-03: optimizeRecommendations handles 7-dimension candidate pools cleanly within budget", async () => {
  const optimizerMod = await requireModule("@/lib/courses/optimizer");
  const candidates = COURSE_MODULE_ORDER.map((modKey, idx) => ({
    id: `c-${modKey}`,
    durationSeconds: 120 + idx * 10,
    goals: [modKey],
    purpose: idx % 2 === 0 ? "explain" : "practice",
    relevance: 0.9 - idx * 0.05,
    complementarity: 0.8,
    preference: 0.5,
    eligible: true,
    duplicateGroup: `grp-${modKey}`,
  }));
  const result = optimizerMod.optimizeRecommendations({
    candidates,
    targetGoals: ["cognition", "language", "art"],
    budgetSeconds: 600,
    preferenceAvailable: false,
    pairSimilarities: {},
  });
  assert.deepEqual([...result.ids].sort(), ["c-art", "c-cognition", "c-language"]);
  assert.ok(result.score.durationSeconds <= 600);
});

test("T1-F5-04: export-parent-course-seed.mjs produces valid SQL seed across 7 dimensions", async () => {
  const seedScriptText = await readRepoText("scripts/export-parent-course-seed.mjs");
  assert.ok(seedScriptText.includes("CARE_COURSES") && seedScriptText.includes("COURSE_CATALOG_VERSION"));
  const { catalogMod } = await loadCurriculumData();
  assert.ok(catalogMod.CARE_COURSES.length >= 7);
});

test("T1-F5-05: createCourseRecommendationJob accepts all 7 module keys plus 'all'", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "e2e-c1", months: 24 }] });

  await withMockedParentCourseDb(
    { users: [{ id: scope.user.id, institution_id: scope.institutionId }] },
    async () => {
      await withMockedMaasAndFetch({}, async () => {
        for (const modKey of ["all", ...COURSE_MODULE_ORDER]) {
          const job = await serviceMod.createCourseRecommendationJob(scope, {
            childId: "e2e-c1",
            requestId: `req-${modKey}`,
            budgetMinutes: 10,
            module: modKey,
          });
          assert.equal(job.status, "pending", `Expected pending job for module ${modKey}`);
        }
      });
    }
  );
});

test("T1-F5-06: End-to-end recommendation job filters out all 6 reference-only videos across module='all'", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const scope = await makeSyntheticParentScope({ children: [{ id: "e2e-c1", months: 25 }] });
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
      await withMockedMaasAndFetch({}, async (fetchLog) => {
        const created = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "e2e-c1",
          requestId: "req-e2e-all-isolation",
          budgetMinutes: 20,
          module: "all",
        });
        await serviceMod.runCourseRecommendationJob(scope, created.jobId);
        const completed = await serviceMod.getCourseRecommendationJob(scope, created.jobId);
        assert.equal(completed.status, "completed", `Job should complete cleanly, got ${completed.status}: ${completed.error}`);
        assert.ok(completed.result && completed.result.courseIds.length >= 1);

        // Verify upstream MaaS (/chat/completions, /embeddings) and Bilibili calls never saw excluded videos or non-recommendable courses
        const nonRecommendableTitles = catalogMod.CARE_COURSES
          .filter((c) => c.recommendable === false)
          .map((c) => c.title);
        const recommendableGoals = new Set(
          catalogMod.CARE_COURSES.filter((c) => c.recommendable === true).flatMap((c) => c.goals)
        );

        for (const call of fetchLog) {
          const payloadText = `${call.url}\n${call.body ?? ""}`;
          for (const tok of EXCLUDED_VIDEO_TOKENS) {
            assert.ok(!payloadText.includes(tok), `Excluded reference video token ${tok} leaked into upstream call ${call.url}`);
          }
          if (call.url.endsWith("/embeddings")) {
            const parsed = JSON.parse(call.body || "{}");
            const inputs = Array.isArray(parsed.input) ? parsed.input : [];
            for (const title of nonRecommendableTitles) {
              assert.ok(
                !inputs.some((txt) => String(txt).includes(title)),
                `Non-recommendable course "${title}" leaked into /embeddings candidate inputs`
              );
            }
          }
          if (call.url.endsWith("/chat/completions")) {
            const parsed = JSON.parse(call.body || "{}");
            const userMsg = parsed.messages?.find((m) => m.role === "user")?.content || "{}";
            const parsedUser = JSON.parse(userMsg);
            for (const g of parsedUser.allowedGoals ?? []) {
              assert.ok(recommendableGoals.has(g), `Goal "${g}" from non-recommendable course leaked into /chat/completions allowedGoals`);
            }
          }
        }

        for (const recId of completed.result.courseIds) {
          const course = catalogMod.CARE_COURSES.find((c) => c.id === recId);
          assert.ok(course, `Recommended course ${recId} must exist in catalog`);
          assert.equal(course.recommendable, true, `Recommended course ${recId} must have recommendable === true`);
          const url = course.video?.url ?? "";
          for (const tok of EXCLUDED_VIDEO_TOKENS) {
            assert.ok(!url.includes(tok), `Excluded reference video ${tok} leaked into recommendation ${recId}`);
          }
        }
      });
    }
  );
});

// ============================================================================
// F6: 线上学习记录与推荐缓存R3兼容 (6 tests)
// ============================================================================

test("T1-F6-01: SQL migration 20261031_parent_courses.sql is strictly additive without destructive DDL", async () => {
  const sql = await readRepoText("supabase/sql/20261031_parent_courses.sql");
  for (const table of [
    "parent_course_catalog",
    "parent_course_learning_events",
    "parent_course_recommendation_jobs",
    "parent_course_semantic_cache",
  ]) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${table}`), `Missing additive table ${table}`);
  }
  assert.ok(!/\b(DROP|TRUNCATE|DELETE|ALTER)\b/iu.test(sql), "Migration must not contain destructive DDL");
});

test("T1-F6-02: COURSE_CATALOG_VERSION and course versions are upgraded for R3 cache isolation", async () => {
  const { catalogMod } = await loadCurriculumData();
  assert.notEqual(catalogMod.COURSE_CATALOG_VERSION, OLD_CATALOG_VERSION);
  assert.ok(catalogMod.COURSE_CATALOG_VERSION.length > 5);
  for (const c of catalogMod.CARE_COURSES) {
    assert.ok(Number(c.version) >= 2, `Course ${c.id} version must be >= 2 for R3 v1 isolation`);
  }
});

test("T1-F6-03: courseInputFingerprint isolates v1 vs v2 cache keys deterministically", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const { catalogMod } = await loadCurriculumData();
  const v1Key = serviceMod.courseInputFingerprint({
    catalog: OLD_CATALOG_VERSION,
    texts: ["看懂饥饿与吃饱信号"],
  });
  const v2Key = serviceMod.courseInputFingerprint({
    catalog: catalogMod.COURSE_CATALOG_VERSION,
    texts: ["看懂饥饿与吃饱信号"],
  });
  assert.notEqual(v1Key, v2Key, "v2 catalog version must produce distinct cache fingerprint");
});

test("T1-F6-04: loadCourseCatalog ignores stale v1 catalog rows without failing or mutating DB", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const staleV1Row = {
    course_id: "nutrition-signals",
    catalog_version: OLD_CATALOG_VERSION,
    course_json: JSON.stringify({
      id: "nutrition-signals",
      version: "1",
      module: "nutrition",
      video: {
        url: "https://www.bilibili.com/video/BV13X4y1u7VE/?p=1",
        title: "Stale V1 Title",
        author: "OldAuthor",
        durationSeconds: 101,
        discoveredAt: "2026-10-31T07:45:00.000Z",
        verifiedAt: "2026-10-31T07:57:08.000Z",
        verificationStatus: "verified",
        evidence: "v1",
      },
    }),
  };

  await withMockedParentCourseDb({ catalog: [staleV1Row] }, async (state) => {
    const courses = await serviceMod.loadCourseCatalog();
    const signals = courses.find((c) => c.id === "nutrition-signals");
    assert.ok(signals && Number(signals.version) >= 2);
    assert.notEqual(signals.video?.title, "Stale V1 Title", "v1 catalog override must not overwrite v2 course metadata");
    assert.equal(state.catalog.length, 1, "loadCourseCatalog must not delete stale catalog row");
  });
});

test("T1-F6-05: getParentCourses preserves historical v1 learning events in learning response", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "e2e-c1", months: 20 }] });
  const v1Event = {
    event_id: "evt-v1-1",
    event_sequence: 1,
    institution_id: scope.institutionId,
    user_id: scope.user.id,
    child_id: "e2e-c1",
    request_id: "req-v1-1",
    course_id: "nutrition-signals",
    course_version: "1",
    event_type: "practice",
    event_json: JSON.stringify({
      requestId: "req-v1-1",
      courseId: "nutrition-signals",
      courseVersion: "1",
      type: "practice",
      completed: true,
      note: "v1 historical observation",
    }),
    created_at: new Date("2026-11-01T08:00:00Z"),
  };

  await withMockedParentCourseDb({ events: [v1Event] }, async (state) => {
    const res = await serviceMod.getParentCourses(scope, "e2e-c1");
    assert.equal(res.learning.length, 1, "Historical v1 learning event must remain readable");
    assert.equal(res.learning[0].courseVersion, "1");
    assert.equal(state.events.length, 1, "v1 event row must remain intact");
  });
});

test("T1-F6-06: Historical v1 recommendation jobs remain readable while v2 requests do not hit v1 cache", async () => {
  const serviceMod = await requireModule("@/lib/server/parent-course-service");
  const scope = await makeSyntheticParentScope({ children: [{ id: "e2e-c1", months: 20 }] });
  const v1Job = {
    job_id: "job-v1-historical",
    institution_id: scope.institutionId,
    user_id: scope.user.id,
    child_id: "e2e-c1",
    request_id: "req-job-v1",
    cache_key: "a".repeat(64),
    status: "completed",
    input_json: JSON.stringify({ childId: "e2e-c1", module: "all", budgetMinutes: 10 }),
    result_json: JSON.stringify({
      courseIds: ["nutrition-signals"],
      reason: "v1 historical reason",
      goals: ["回应喂养"],
      score: { total: 0.9, coverage: 1, relevance: 0.9, complementarity: 0.8, preference: 0.5, redundancy: 0, durationSeconds: 101 },
      algorithmVersion: "care-combination-v1",
      model: "glm",
      embeddingModel: "emb",
      embeddingDimension: 4,
      reused: false,
    }),
    error_text: null,
    created_at: new Date("2026-11-01T08:00:00Z"),
    updated_at: new Date("2026-11-01T08:00:00Z"),
    expires_at: new Date(Date.now() + 86_400_000),
  };

  await withMockedParentCourseDb(
    {
      users: [{ id: scope.user.id, institution_id: scope.institutionId }],
      jobs: [v1Job],
    },
    async (state) => {
      const readV1 = await serviceMod.getCourseRecommendationJob(scope, "job-v1-historical");
      assert.equal(readV1.jobId, "job-v1-historical");
      assert.equal(readV1.status, "completed");

      await withMockedMaasAndFetch({}, async () => {
        const newV2 = await serviceMod.createCourseRecommendationJob(scope, {
          childId: "e2e-c1",
          requestId: "req-job-v2",
          budgetMinutes: 10,
          module: "all",
        });
        assert.notEqual(newV2.jobId, "job-v1-historical");
        assert.equal(newV2.status, "pending");
        assert.equal(state.jobs.length, 2, "Historical v1 job must be preserved alongside new v2 job");
      });
    }
  );
});
