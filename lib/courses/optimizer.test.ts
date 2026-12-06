import assert from "node:assert/strict";
import test from "node:test";
import {
  CARE_COURSES,
  COURSE_CATALOG_VERSION,
  safeBilibiliUrl,
  safeExternalUrl,
  sanitizeExternalUrl,
} from "./catalog";
import { SEVEN_DOMAIN_CURRICULUM } from "./curriculum";
import {
  evaluateCombination,
  isRecommendableCourse,
  normalizedCosine,
  optimizeRecommendations,
  pairKey,
  reuseRecommendations,
  selectBalancedCandidates,
  type OptimizationInput,
  type RecommendationCandidate,
} from "./optimizer";
import { COURSE_MODULE_KEYS, COURSE_MODULE_LABELS } from "./types";

const candidate = (
  id: string,
  overrides: Partial<RecommendationCandidate> = {},
): RecommendationCandidate => ({
  id,
  durationSeconds: 120,
  goals: ["feeding"],
  purpose: "explain",
  relevance: 0.8,
  complementarity: 0.6,
  preference: 0.5,
  eligible: true,
  duplicateGroup: "",
  ...overrides,
});

const input = (
  candidates: RecommendationCandidate[],
  overrides: Partial<OptimizationInput> = {},
): OptimizationInput => ({
  candidates,
  targetGoals: ["feeding"],
  budgetSeconds: 300,
  preferenceAvailable: false,
  pairSimilarities: {},
  ...overrides,
});

const EXCLUDED_UNSUITABLE_BVS = [
  "BV1oL411x7En", // lcOeBAT
  "BV1tr3Q6xE7b", // zqnERj7
  "BV1Sqq6Y8EKb", // VhZhru3
  "BV1Jb4y1X78m", // ZhnW84N
  "BV1144y187pm", // C4YGwCn
  "BV1Xr4y157yt", // HjGcapk
];

test("seven-domain module keys and labels match Table 1 in exact order", () => {
  assert.deepEqual(COURSE_MODULE_KEYS, [
    "movement",
    "nutrition",
    "psychology",
    "cognition",
    "language",
    "art",
    "life-care",
  ]);
  assert.deepEqual(COURSE_MODULE_LABELS, {
    movement: "运动与健康",
    nutrition: "营养与食育",
    psychology: "情绪心理与社会性",
    cognition: "认知探索",
    language: "语言与多元启蒙",
    art: "艺术审美与表现",
    "life-care": "生活保育与习惯养成",
  });
});

test("SEVEN_DOMAIN_CURRICULUM preserves complete Sections 1-10 specification", () => {
  assert.equal(SEVEN_DOMAIN_CURRICULUM.title, "0—3岁托育七元课程体系");
  assert.equal(SEVEN_DOMAIN_CURRICULUM.policyBases.documents.length, 2);
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.policyBases.documents[0].documentNumber,
    "国卫人口发〔2021〕2号",
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.policyBases.documents[0].issuedDate,
    "2021年1月12日",
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.policyBases.documents[1].documentNumber,
    "国卫办妇幼函〔2024〕467号",
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.policyBases.documents[1].issuedDate,
    "2025年2月8日",
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.policyBases.theoreticalBasis.intelligences.length,
    8,
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.legacyRetainedMappings.length,
    3,
  );
  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.relationToThreeDomains.addedDimensions.length,
    4,
  );
  assert.equal(SEVEN_DOMAIN_CURRICULUM.table1.rows.length, 7);
  assert.deepEqual(
    SEVEN_DOMAIN_CURRICULUM.table1.rows.map((row) => row.module),
    [...COURSE_MODULE_KEYS],
  );

  assert.equal(SEVEN_DOMAIN_CURRICULUM.dimensions.length, 7);
  assert.deepEqual(
    SEVEN_DOMAIN_CURRICULUM.dimensions.map((dim) => dim.subItems.length),
    [5, 6, 5, 5, 6, 4, 5],
  );
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[0].intro, /4—6岁/);
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[1].subItems[5].details, /药食同源只做体验、不做诊疗/);
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[3].intro, /可操作的实物与感官经验/);
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[4].intro, /不得挤占母语互动时间/);
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[5].intro, /过程体验为目的，不追求成品/);
  assert.match(SEVEN_DOMAIN_CURRICULUM.dimensions[6].intro, /生活照料本身即课程内容/);

  const allCurriculumVideos = SEVEN_DOMAIN_CURRICULUM.dimensions.flatMap(
    (dim) => dim.videoLinks,
  );
  assert.equal(allCurriculumVideos.length, 8);
  assert.deepEqual(
    allCurriculumVideos.filter((v) => v.recommendable).map((v) => v.bvid),
    ["BV14v4y137ke", "BV14c411N7RL"],
  );
  assert.deepEqual(
    allCurriculumVideos.filter((v) => !v.recommendable).map((v) => v.bvid),
    EXCLUDED_UNSUITABLE_BVS,
  );

  const rules = SEVEN_DOMAIN_CURRICULUM.implementationRules;
  assert.equal(rules.principles.length, 4);
  assert.deepEqual(rules.ageStageRule.stages, [
    "7—12个月",
    "13—24个月",
    "25—36个月",
  ]);
  assert.match(rules.ageStageRule.mixedAgeRule, /同一活动、分层目标/);
  assert.equal(rules.teacherRatioAndGrowthRecord.standardBasis, "《托育机构设置标准（试行）》");
  assert.deepEqual(rules.teacherRatioAndGrowthRecord.ratios, [
    { classType: "乳儿班", ratio: "1:3" },
    { classType: "托小班", ratio: "1:5" },
    { classType: "托大班", ratio: "1:7" },
  ]);
  assert.equal(rules.prohibitions.length, 3);

  assert.equal(
    SEVEN_DOMAIN_CURRICULUM.referencesSection.unifiedAccessDate,
    "2026年11月11日",
  );
  assert.equal(SEVEN_DOMAIN_CURRICULUM.referencesSection.references.length, 7);
  assert.deepEqual(
    SEVEN_DOMAIN_CURRICULUM.referencesSection.references.map((ref) => ref.number),
    [1, 2, 3, 4, 5, 6, 7],
  );
});

test("URL and Unicode hygiene removes U+2011 and validates all external and Bilibili links", () => {
  assert.equal(JSON.stringify(SEVEN_DOMAIN_CURRICULUM).includes("\u2011"), false);
  assert.equal(JSON.stringify(CARE_COURSES).includes("\u2011"), false);

  for (const dim of SEVEN_DOMAIN_CURRICULUM.dimensions) {
    for (const link of dim.externalLinks) {
      assert(safeExternalUrl(link.url), `Invalid external URL: ${link.url}`);
    }
    for (const video of dim.videoLinks) {
      assert(safeExternalUrl(video.shortUrl), `Invalid short URL: ${video.shortUrl}`);
      assert(safeBilibiliUrl(video.canonicalUrl), `Invalid canonical Bilibili URL: ${video.canonicalUrl}`);
    }
  }
  for (const ref of SEVEN_DOMAIN_CURRICULUM.referencesSection.references) {
    assert(safeExternalUrl(ref.url), `Invalid reference URL: ${ref.url}`);
  }

  assert.equal(
    safeExternalUrl("https://pz.harvard.edu/projects/multiple-intelligence-schools"),
    "https://pz.harvard.edu/projects/multiple-intelligence-schools",
  );
  assert.equal(
    safeExternalUrl("https://pz.harvard.edu/projects/multiple \u2011intelligence\u2011schools"),
    null,
  );
  assert.equal(
    sanitizeExternalUrl("https://pz.harvard.edu/projects/multiple \u2011intelligence\u2011schools"),
    "https://pz.harvard.edu/projects/multiple-intelligence-schools",
  );
  assert.equal(
    safeExternalUrl("http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060"),
    "http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060",
  );
  assert.equal(
    safeExternalUrl("http://www.bilibili.com/video/BV13X4y1u7VE/"),
    null,
  );
  assert.equal(safeExternalUrl("https://b23.tv/0EB6S5z"), "https://b23.tv/0EB6S5z");
  assert.equal(safeExternalUrl("https://b23.tv/"), null);
  assert.equal(safeExternalUrl("https://b23.tv/0EB6S5z?foo=bar"), null);
  assert.equal(safeExternalUrl("https://b23.tv/0EB6S5z#hash"), null);
  assert.equal(safeExternalUrl("https://evil.test/path"), null);
});

test("Bilibili URL whitelist rejects arbitrary hosts, credentials, whitespace, U+2011, and invalid parts", () => {
  assert.equal(
    safeBilibiliUrl("https://www.bilibili.com/video/BV13X4y1u7VE/?p=2"),
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=2",
  );
  for (const value of [
    "http://www.bilibili.com/video/BV13X4y1u7VE/",
    "https://evil.test/video/BV13X4y1u7VE/",
    "https://www.bilibili.com.evil.test/video/BV13X4y1u7VE/",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=0",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=1&p=evil",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?p=1&p=2",
    "https://www.bilibili.com/video/BV13X4y1u7VE/?foo=1",
    "https://www.bilibili.com/video/BV13X4y1u7VE/#hash",
    "https://user:pass@www.bilibili.com/video/BV13X4y1u7VE/",
    "https://www.bilibili.com/video/BV13X4y1u7VE/ extra",
    "https://www.bilibili.com/video/BV13X4\u20111u7VE/",
    "javascript:alert(1)",
  ]) {
    assert.equal(safeBilibiliUrl(value), null);
  }
});

test("catalog preserves legacy ids, bumps versions, covers all 7 domains, and isolates recommendation videos", () => {
  assert.equal(COURSE_CATALOG_VERSION, "care-seven-domains-20261206-v1");
  assert.equal(CARE_COURSES.length, 20);
  assert.equal(CARE_COURSES[0].id, "nutrition-signals");

  const legacyIds = [
    "nutrition-signals",
    "nutrition-first-food",
    "nutrition-texture",
    "psychology-attachment",
    "psychology-response",
    "psychology-peers",
    "movement-floor",
    "movement-family",
    "movement-coordination",
  ];
  for (const legacyId of legacyIds) {
    const course = CARE_COURSES.find((item) => item.id === legacyId);
    assert.ok(course, `Missing legacy course: ${legacyId}`);
    assert.equal(course.version, "2");
    assert.equal(course.recommendable, true);
  }
  const peersCourse = CARE_COURSES.find((item) => item.id === "psychology-peers")!;
  assert.equal(peersCourse.minAgeMonths, 24);
  assert.equal(peersCourse.maxAgeMonths, 36);

  for (const moduleKey of COURSE_MODULE_KEYS) {
    assert(
      CARE_COURSES.filter((course) => course.module === moduleKey).length >= 2,
      `Expected >=2 courses in module ${moduleKey}`,
    );
  }

  const recommendableCourses = CARE_COURSES.filter((course) => course.recommendable);
  const nonRecommendableCourses = CARE_COURSES.filter((course) => !course.recommendable);
  assert.equal(recommendableCourses.length, 11);
  assert.equal(nonRecommendableCourses.length, 9);

  for (const course of CARE_COURSES) {
    assert.equal(course.version, "2");
    assert(course.ageBand.length > 0);
    assert(course.tags.length > 0);
    assert(course.multipleIntelligences.length > 0);
    assert(course.cards.length >= 2 && course.question.choices.length >= 2 && course.practice);
    assert(course.question.answer >= 0 && course.question.answer < course.question.choices.length);

    if (course.recommendable) {
      assert(course.video, `Recommendable course ${course.id} must have video`);
      assert(safeBilibiliUrl(course.video.url));
      assert(course.video.durationSeconds && course.video.durationSeconds > 0);
      assert.equal(course.video.verificationStatus, "verified");
      assert.equal(isRecommendableCourse(course), true);
      for (const badBv of EXCLUDED_UNSUITABLE_BVS) {
        assert.equal(
          course.video.url.includes(badBv),
          false,
          `Unsuitable video ${badBv} must never be attached to recommendable course ${course.id}`,
        );
      }
    } else {
      assert.equal(course.video, undefined);
      assert.equal(isRecommendableCourse(course), false);
    }
  }

  assert.ok(
    recommendableCourses.some((course) => course.video?.url.includes("BV14v4y137ke")),
  );
  assert.ok(
    recommendableCourses.some((course) => course.video?.url.includes("BV14c411N7RL")),
  );

  for (const course of CARE_COURSES.filter(
    (item) => item.module === "nutrition" || item.module === "psychology",
  )) {
    assert.ok(
      Array.isArray(course.referenceVideos) && course.referenceVideos.length > 0,
      `Course ${course.id} must attach dimension referenceVideos`,
    );
    assert.equal(
      course.referenceVideos.every((video) => !video.recommendable),
      true,
    );
  }
});

test("isRecommendableCourse enforces video verification and duration invariants", () => {
  const base = CARE_COURSES[0];
  assert.equal(isRecommendableCourse(base), true);
  assert.equal(isRecommendableCourse({ ...base, recommendable: false }), false);
  assert.equal(isRecommendableCourse({ ...base, video: undefined }), false);
  assert.equal(
    isRecommendableCourse({
      ...base,
      video: { ...base.video!, durationSeconds: 0 },
    }),
    false,
  );
  assert.equal(
    isRecommendableCourse({
      ...base,
      video: { ...base.video!, url: "https://evil.test/video/BV13X4y1u7VE/" },
    }),
    false,
  );
});

test("selectBalancedCandidates preserves round-robin fairness across all 7 domains", () => {
  const pool = COURSE_MODULE_KEYS.flatMap((moduleKey) =>
    Array.from({ length: 5 }, (_, index) => ({
      id: `${moduleKey}-${index + 1}`,
      module: moduleKey,
    })),
  );
  const selected = selectBalancedCandidates(pool, COURSE_MODULE_KEYS, 20);
  assert.equal(selected.length, 20);
  for (const moduleKey of COURSE_MODULE_KEYS) {
    assert(
      selected.filter((item) => item.module === moduleKey).length >= 2,
      `Expected balanced representation for ${moduleKey}`,
    );
  }
  assert.deepEqual(
    selected.slice(0, 7).map((item) => item.module),
    [...COURSE_MODULE_KEYS],
  );
  assert.throws(() => selectBalancedCandidates(pool, COURSE_MODULE_KEYS, -1), /limit/);
});

test("selectBalancedCandidates deduplicates duplicate moduleOrder keys", () => {
  const courses = [
    { id: "m1", module: "movement" as const },
    { id: "m2", module: "movement" as const },
    { id: "n1", module: "nutrition" as const },
  ];
  const selected = selectBalancedCandidates(
    courses,
    ["movement", "movement", "nutrition"],
    20,
  );
  assert.deepEqual(
    selected.map((item) => item.id),
    ["m1", "n1", "m2"],
  );
  assert.equal(new Set(selected.map((item) => item.id)).size, selected.length);
});

test("hard video budget rejects excess duration and unknown/zero duration", () => {
  const data = input([
    candidate("long", { durationSeconds: 301 }),
    candidate("unknown", { durationSeconds: 0 }),
    candidate("short"),
  ]);
  assert.deepEqual(optimizeRecommendations(data).ids, ["short"]);
  assert.equal(evaluateCombination(data, ["long"]), null);
  assert.equal(evaluateCombination(data, ["unknown"]), null);
});

test("duplicate video groups cannot be recommended twice", () => {
  const data = input([
    candidate("a", { duplicateGroup: "same-video" }),
    candidate("b", { duplicateGroup: "same-video" }),
  ]);
  assert.equal(evaluateCombination(data, ["a", "b"]), null);
  assert.equal(optimizeRecommendations(data).ids.length, 1);
});

test("combined goal coverage can beat a single highly relevant resource", () => {
  const data = input(
    [
      candidate("nutrition", { goals: ["feeding"], relevance: 1 }),
      candidate("emotion", {
        goals: ["emotion"],
        purpose: "practice",
        relevance: 0.8,
        complementarity: 1,
      }),
    ],
    { targetGoals: ["feeding", "emotion"] },
  );
  assert.deepEqual(optimizeRecommendations(data).ids, ["emotion", "nutrition"]);
});

test("irrelevant and ineligible content is never selected", () => {
  const data = input([candidate("excluded", { eligible: false }), candidate("valid")]);
  assert.deepEqual(optimizeRecommendations(data).ids, ["valid"]);
  assert.deepEqual(optimizeRecommendations(input([candidate("a")], { targetGoals: [] })).ids, []);
});

test("optimizer enumerates the complete finite 1-to-3 combination space", () => {
  const data = input(
    Array.from({ length: 20 }, (_, index) =>
      candidate(`id-${String(index).padStart(2, "0")}`, { durationSeconds: 1 }),
    ),
  );
  const result = optimizeRecommendations(data);
  assert.equal(result.evaluatedCombinations, 1350);
  assert(result.ids.length <= 3);
  assert.throws(
    () => optimizeRecommendations(input([...data.candidates, candidate("extra")])),
    /Invalid recommendation input/,
  );
});

test("selection is deterministic across input order and chooses shorter ties", () => {
  const data = input([
    candidate("z", { durationSeconds: 110 }),
    candidate("a", { durationSeconds: 100 }),
  ]);
  assert.deepEqual(optimizeRecommendations(data).ids, ["a"]);
  assert.deepEqual(
    optimizeRecommendations({ ...data, candidates: [...data.candidates].reverse() }).ids,
    ["a"],
  );
});

test("independent evaluation rejects tampered ids and duplicated resources", () => {
  const data = input([candidate("a")]);
  assert.equal(evaluateCombination(data, ["missing"]), null);
  assert.equal(evaluateCombination(data, ["a", "a"]), null);
});

test("semantic redundancy is penalized for same-purpose pairs", () => {
  const resources = [candidate("a"), candidate("b")];
  const duplicate = evaluateCombination(
    input(resources, { pairSimilarities: { [pairKey("a", "b")]: 1 } }),
    ["a", "b"],
  )!;
  const diverse = evaluateCombination(
    input([resources[0], { ...resources[1], purpose: "practice" }], {
      pairSimilarities: { [pairKey("a", "b")]: 1 },
    }),
    ["a", "b"],
  )!;
  assert.equal(duplicate.redundancy, 1);
  assert.equal(diverse.redundancy, 0);
  assert(diverse.total > duplicate.total);
});

test("reuse requires current feasibility and the explicit 0.02 score gap", () => {
  const data = input([
    candidate("best", { relevance: 1 }),
    candidate("near", { relevance: 0.99 }),
    candidate("poor", { relevance: 0.1 }),
  ]);
  assert.equal(reuseRecommendations(data, ["near"]).reused, true);
  assert.equal(reuseRecommendations(data, ["poor"]).reused, false);
  assert.equal(reuseRecommendations(data, ["missing"]).reused, false);
});

test("embedding validation rejects invalid spaces and zero vectors", () => {
  assert.equal(normalizedCosine([1, 0], [1, 0]), 1);
  assert.equal(normalizedCosine([1, 0], [-1, 0]), 0);
  assert.throws(() => normalizedCosine([1], [1, 2]), /dimension/);
  assert.throws(() => normalizedCosine([0, 0], [1, 0]), /Zero/);
  assert.throws(() => normalizedCosine([NaN], [1]), /value/);
});

test("invalid model features are rejected instead of appearing as empty recommendations", () => {
  assert.throws(
    () => optimizeRecommendations(input([candidate("a", { relevance: NaN })])),
    /features/,
  );
  assert.throws(
    () => optimizeRecommendations(input([candidate("a"), candidate("a")])),
    /candidate/,
  );
});

test("G5: safeExternalUrl and safeBilibiliUrl reject invisible Unicode chars and sanitizeExternalUrl strips them", () => {
  const invisibleChars = ["\u180e", "\u200b", "\u00ad", "\u200d", "\u202e", "\u2060", "\u2066", "\u2069", "\ufeff", "\u2010", "\u2212"];
  for (const ch of invisibleChars) {
    assert.equal(
      safeExternalUrl(`https://pz.harvard.edu/projects/multiple${ch}-intelligence-schools`),
      null,
      `safeExternalUrl must reject invisible/special char ${JSON.stringify(ch)}`,
    );
    assert.equal(
      safeBilibiliUrl(`https://www.bilibili.com/video/BV13X4${ch}1u7VE/`),
      null,
      `safeBilibiliUrl must reject invisible/special char ${JSON.stringify(ch)}`,
    );
  }
  assert.equal(
    sanitizeExternalUrl("https://pz.harvard.edu/projects/multiple \u180e\u200b\u00ad\u2060\u2066\u2011intelligence\u2212schools\u202e\u2069"),
    "https://pz.harvard.edu/projects/multiple-intelligence-schools",
  );
});

test("G6: evaluateCombination deduplicates candidate.goals before computing redundancy", () => {
  const resources = [
    candidate("a", { goals: ["g1", "g1"], purpose: "explain" }),
    candidate("b", { goals: ["g1"], purpose: "explain" }),
  ];
  const score = evaluateCombination(
    input(resources, { targetGoals: ["g1"] }),
    ["a", "b"],
  );
  assert.ok(score);
  assert.equal(score.redundancy, 1);
});
