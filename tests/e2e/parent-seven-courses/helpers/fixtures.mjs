import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../../../..");

export const OLD_CATALOG_VERSION = "care-three-domains-20261031-v1";

export const OLD_THREE_DOMAIN_LABELS = [
  "营养教育",
  "心理健康支持",
  "体育活动指导",
];

export const STALE_TOP_LEVEL_BRANDING = [
  "三元课程与智慧推荐",
  "全部三元课程",
  "三元课程仅家长账号可访问",
  "家长三元课程与智慧推荐",
];

export const COURSE_MODULE_ORDER = [
  "movement",
  "nutrition",
  "psychology",
  "cognition",
  "language",
  "art",
  "life-care",
];

export const SEVEN_DIMENSIONS = [
  {
    order: 1,
    key: "movement",
    label: "运动与健康",
    outlineAspect: "动作",
    intelligences: ["肢体—动觉"],
    legacySubModule: "体育",
    subItems: [
      "大运动发展",
      "精细动作发展",
      "感觉统合活动",
      "注意力与执行功能启蒙",
      "体能与运动安全",
    ],
    books: ["婴幼儿动作发展与训练", "婴幼儿保育活动"],
    bookAuthors: ["代娅丽", "胡红梅", "陈艳丽"],
    webUrls: [
      "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
      "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
    ],
    referenceOnlyVideoShortcodes: ["lcOeBAT", "zqnERj7", "VhZhru3"],
    eligibleVideoShortcodes: [],
  },
  {
    order: 2,
    key: "nutrition",
    label: "营养与食育",
    outlineAspect: "营养与喂养",
    intelligences: ["自然观察", "肢体—动觉"],
    legacySubModule: "营养",
    subItems: [
      "饮食认知",
      "饮食行为养成",
      "食育操作技能",
      "饮食情感体验",
      "饮食文化启蒙",
      "营养保育照护",
    ],
    requiredClauses: ["药食同源只做体验、不做诊疗"],
    books: ["婴幼儿膳食与营养", "婴幼儿营养与科学喂养"],
    bookAuthors: ["苏云晶", "赵妍", "甘文玲"],
    webUrls: [
      "https://www.nhc.gov.cn/fys/c100077/202211/6e6de36e041f4308a0b1d887ec9a1eb4.shtml",
    ],
    referenceOnlyVideoShortcodes: ["ZhnW84N"],
    eligibleVideoShortcodes: [],
  },
  {
    order: 3,
    key: "psychology",
    label: "情绪心理与社会性",
    outlineAspect: "情感与社会性",
    intelligences: ["人际", "内省"],
    legacySubModule: "心理",
    subItems: [
      "情绪感知与调节",
      "自我意识与安全感",
      "社会交往能力",
      "规则与品格启蒙",
      "生活适应与心理支持",
    ],
    books: ["婴幼儿身心发展及保育（第二版）", "儿童社会性发展指南：理论到实践"],
    bookAuthors: ["孙明红"],
    webUrls: [
      "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
      "https://higher.smartedu.cn/course/6786f058225d72705e5dd197",
    ],
    referenceOnlyVideoShortcodes: ["C4YGwCn"],
    eligibleVideoShortcodes: ["0EB6S5z"],
  },
  {
    order: 4,
    key: "cognition",
    label: "认知探索",
    outlineAspect: "认知",
    intelligences: ["逻辑—数学", "空间", "自然观察"],
    legacySubModule: null,
    subItems: [
      "五感感官探索",
      "基础概念认知",
      "自然与科学启蒙",
      "思维与问题解决",
      "专注力与记忆力启蒙",
    ],
    requiredClauses: ["不以讲解与识记为主"],
    books: ["婴幼儿保育活动", "0—3岁婴幼儿的保育与教育"],
    bookAuthors: ["陈艳丽", "文颐"],
    webUrls: [
      "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
      "https://pz.harvard.edu/projects/multiple-intelligence-schools",
    ],
    referenceOnlyVideoShortcodes: ["HjGcapk"],
    eligibleVideoShortcodes: [],
  },
  {
    order: 5,
    key: "language",
    label: "语言与多元启蒙",
    outlineAspect: "语言",
    intelligences: ["语言"],
    legacySubModule: null,
    subItems: [
      "母语倾听与理解",
      "母语口语表达",
      "早期阅读",
      "文学体验",
      "外语与小语种浸润",
      "非语言沟通",
    ],
    requiredClauses: ["母语发展是本维度的第一任务"],
    books: ["婴幼儿语言发展、评估与活动指导"],
    bookAuthors: ["徐莉", "莫立芸"],
    webUrls: [
      "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
    ],
    referenceOnlyVideoShortcodes: [],
    eligibleVideoShortcodes: ["v4EDlO9"],
  },
  {
    order: 6,
    key: "art",
    label: "艺术审美与表现",
    outlineAspect: "大纲未单列",
    intelligences: ["音乐", "空间"],
    legacySubModule: null,
    subItems: [
      "音乐律动",
      "美术创意表达",
      "戏剧与表演",
      "审美感知",
    ],
    requiredClauses: ["过程体验", "不追求成品"],
    books: ["婴幼儿艺术启蒙与指导"],
    bookAuthors: ["陈荣"],
    webUrls: [
      "https://pz.harvard.edu/projects/multiple-intelligence-schools",
    ],
    referenceOnlyVideoShortcodes: [],
    eligibleVideoShortcodes: [],
  },
  {
    order: 7,
    key: "life-care",
    label: "生活保育与习惯养成",
    outlineAspect: "生活与卫生习惯、睡眠",
    intelligences: ["内省"],
    legacySubModule: null,
    subItems: [
      "盥洗与卫生习惯",
      "睡眠作息",
      "生活自理",
      "安全生活启蒙",
      "家园共育配套",
    ],
    books: ["婴幼儿生活保育（第二版）", "婴幼儿保育活动"],
    bookAuthors: ["周昶", "尹毅", "陈艳丽"],
    webUrls: [
      "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
      "https://www.gov.cn/zhengce/zhengceku/202502/content_7002859.htm",
    ],
    referenceOnlyVideoShortcodes: [],
    eligibleVideoShortcodes: [],
  },
];

export const GARDNER_EIGHT_INTELLIGENCES = [
  "语言",
  "逻辑—数学",
  "空间",
  "肢体—动觉",
  "音乐",
  "人际",
  "内省",
  "自然观察",
];

export const POLICY_BASES = {
  nhcOutline: {
    title: "托育机构保育指导大纲（试行）",
    docNumber: "国卫人口发〔2021〕2号",
    issuedDate: "2021年1月12日",
    explainedDate: "2021年1月13日",
    url: "https://www.nhc.gov.cn/rkjcyjtfzs/c100147/202101/28ad10c0d35c49d288a5a1567ca1d74e.shtml",
  },
  nhcEarlyDev: {
    title: "婴幼儿早期发展服务指南（试行）",
    docNumber: "国卫办妇幼函〔2024〕467号",
    publishedDate: "2025年2月8日",
    url: "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
  },
  gardner: {
    book: "智能的结构",
    year: "1983",
    researchers: ["施慧如", "梁珀华"],
  },
};

export const IMPLEMENTATION_RULES = {
  principles: ["尊重儿童", "安全健康", "积极回应", "科学规范"],
  ageStages: ["7—12个月", "13—24个月", "25—36个月"],
  mixedAgeRule: "同一活动、分层目标",
  teacherRatios: ["乳儿班1:3", "托小班1:5", "托大班1:7"],
  growthRecordKeywords: ["成长记录", "观察事实", "下一周"],
  prohibitions: [
    "不进行识字、计算等超前训练",
    "外语浸润不挤占母语互动时间",
    "艺术活动不追求成品与技巧评比",
  ],
  zhengStudyCaveat: {
    author: "郑权良",
    sampleAge: "4—6岁",
    boundaryTokens: ["不直接适用于0—3岁", "不能直接推及0—3岁", "不作为0—3岁的效果承诺"],
  },
};

export const UNIFIED_ACCESS_DATE = "2026年11月11日";

export const SECTION_TEN_REFERENCES = [
  {
    index: 1,
    marker: "[1]",
    label: "托育机构保育指导大纲（试行）",
    pubDates: ["2021年1月12日", "2021年1月13日"],
    docNumber: "国卫人口发〔2021〕2号",
    url: "https://www.nhc.gov.cn/rkjcyjtfzs/c100147/202101/28ad10c0d35c49d288a5a1567ca1d74e.shtml",
  },
  {
    index: 2,
    marker: "[2]",
    label: "婴幼儿早期发展服务指南（试行）",
    pubDates: ["2025年2月8日"],
    docNumber: "国卫办妇幼函〔2024〕467号",
    url: "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
  },
  {
    index: 3,
    marker: "[3]",
    label: "Harvard Project Zero",
    pubDates: ["2025年7月18日"],
    url: "https://pz.harvard.edu/projects/multiple-intelligence-schools",
  },
  {
    index: 4,
    marker: "[4]",
    label: "施慧如、梁珀华",
    pubDates: ["2016年9月"],
    url: "https://cce.hk.edu.tw/",
  },
  {
    index: 5,
    marker: "[5]",
    label: "闫坤",
    pubDates: ["2025年8月"],
    url: "https://pdf.hanspub.org/ap_1135773.pdf",
  },
  {
    index: 6,
    marker: "[6]",
    label: "郑权良",
    pubDates: ["2024年2月"],
    url: "http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060",
  },
  {
    index: 7,
    marker: "[7]",
    label: "张议月、王晶",
    pubDates: ["2023年9月"],
    url: "https://qikan.cqvip.com/Qikan/Article/Detail?id=7110513256",
  },
];

export const HARVARD_PZ_CANONICAL_URL =
  "https://pz.harvard.edu/projects/multiple-intelligence-schools";

export const SMARTEDU_CANONICAL_URLS = [
  "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
  "https://higher.smartedu.cn/course/6786f058225d72705e5dd197",
];

export const ALL_CANONICAL_EXTERNAL_URLS = [
  HARVARD_PZ_CANONICAL_URL,
  ...SMARTEDU_CANONICAL_URLS,
  "https://www.nhc.gov.cn/rkjcyjtfzs/c100147/202101/28ad10c0d35c49d288a5a1567ca1d74e.shtml",
  "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
  "https://www.nhc.gov.cn/fys/c100077/202211/6e6de36e041f4308a0b1d887ec9a1eb4.shtml",
  "https://www.gov.cn/zhengce/zhengceku/202502/content_7002859.htm",
  "https://cce.hk.edu.tw/",
  "https://pdf.hanspub.org/ap_1135773.pdf",
  "http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060",
  "https://qikan.cqvip.com/Qikan/Article/Detail?id=7110513256",
];

/**
 * 6 reference-only Bilibili videos from ORIGINAL_REQUEST.md that MUST NEVER enter smart recommendations.
 */
export const EXCLUDED_REFERENCE_VIDEOS = [
  { shortCode: "lcOeBAT", bvId: "BV1oL411x7En", shortUrl: "https://b23.tv/lcOeBAT" },
  { shortCode: "zqnERj7", bvId: "BV1tr3Q6xE7b", shortUrl: "https://b23.tv/zqnERj7" },
  { shortCode: "VhZhru3", bvId: "BV1Sqq6Y8EKb", shortUrl: "https://b23.tv/VhZhru3" },
  { shortCode: "ZhnW84N", bvId: "BV1Jb4y1X78m", shortUrl: "https://b23.tv/ZhnW84N" },
  { shortCode: "C4YGwCn", bvId: "BV1144y187pm", shortUrl: "https://b23.tv/C4YGwCn" },
  { shortCode: "HjGcapk", bvId: "BV1Xr4y157yt", shortUrl: "https://b23.tv/HjGcapk" },
];

export const EXCLUDED_VIDEO_TOKENS = EXCLUDED_REFERENCE_VIDEOS.flatMap((v) => [
  v.shortCode,
  v.bvId,
]);

/**
 * 7 existing verified 0-3 videos + 2 newly verified 0-3 parent videos from ORIGINAL_REQUEST.md.
 */
export const ELIGIBLE_PARENT_VIDEOS = [
  { bvId: "BV13X4y1u7VE", p: 1 },
  { bvId: "BV13X4y1u7VE", p: 2 },
  { bvId: "BV1wQ1sB9EGQ" },
  { bvId: "BV1MT4y1i7Xn" },
  { bvId: "BV1vcNa68EmW", p: 1 },
  { bvId: "BV1S1421d77j" },
  { bvId: "BV1UMQiB5Eay" },
  { bvId: "BV1Yf4y1u7c2" },
  { shortCode: "0EB6S5z", bvId: "BV14v4y137ke" },
  { shortCode: "v4EDlO9", bvId: "BV14c411N7RL" },
];

export function normalizeDashes(text) {
  return String(text ?? "").replace(/[\u2010-\u2015\u2212]/gu, "-");
}

export function includesNormalized(haystack, needle) {
  return normalizeDashes(haystack).includes(normalizeDashes(needle));
}

export function assertNoBrokenUrlChars(url, label = "URL") {
  assert.equal(typeof url, "string", `${label} must be a string`);
  assert.ok(url.length > 0, `${label} must be non-empty`);
  assert.ok(
    !/[\s\u00a0\u00ad\u200b-\u200f\u202a-\u202e\u2010-\u2015\u2212\ufeff]/u.test(url),
    `${label} contains whitespace, non-ASCII hyphen, or invisible format chars: ${JSON.stringify(url)}`
  );
  assert.ok(!/[\u0000-\u001f\u007f]/u.test(url), `${label} contains control characters: ${JSON.stringify(url)}`);
}

export async function dynamicImport(specifier) {
  try {
    const mod = await import(specifier);
    return { ok: true, mod, error: null };
  } catch (error) {
    return { ok: false, mod: null, error };
  }
}

export async function requireModule(specifier) {
  const result = await dynamicImport(specifier);
  assert.ok(
    result.ok,
    `Expected module ${specifier} to load cleanly: ${result.error instanceof Error ? result.error.message : String(result.error)}`
  );
  return result.mod;
}

export async function loadCurriculumData() {
  const curriculumMod = await dynamicImport("@/lib/courses/curriculum");
  const catalogMod = await requireModule("@/lib/courses/catalog");
  const typesMod = await requireModule("@/lib/courses/types");
  const curriculum =
    curriculumMod.mod?.SEVEN_DOMAIN_CURRICULUM ??
    catalogMod.SEVEN_DOMAIN_CURRICULUM ??
    null;

  assert.ok(
    curriculum && typeof curriculum === "object",
    "SEVEN_DOMAIN_CURRICULUM must be exported by @/lib/courses/curriculum or @/lib/courses/catalog"
  );

  return { curriculum, catalogMod, typesMod, curriculumMod: curriculumMod.mod };
}

export async function readRepoText(relPath) {
  return readFile(path.join(REPO_ROOT, relPath), "utf8");
}

/**
 * Finds occurrences of stale top-level "三元课程" while allowing only the explicit
 * historical relation phrases required by Section 1(二) ("与原‘三元课程’的关系",
 * "原‘三元课程’...", "‘三元课程’不再作为顶层分类").
 * Masks ONLY the matched historical phrase per occurrence (never an entire line),
 * so single-line JSON/JSX containing both historical and stale text still fails.
 */
export function findStaleThreeDomainUsages(text) {
  const hits = [];
  for (const label of STALE_TOP_LEVEL_BRANDING) {
    if (text.includes(label)) hits.push(label);
  }
  for (const label of OLD_THREE_DOMAIN_LABELS) {
    if (text.includes(label)) hits.push(label);
  }
  const lines = text.split(/\r?\n/u);
  lines.forEach((line, index) => {
    if (!line.includes("三元课程")) return;
    const maskedLine = line
      .replace(/与?原[“"']?三元课程[”"']?/gu, "")
      .replace(/[“"']?三元课程[”"']?不再作为顶层分类/gu, "");
    for (const match of maskedLine.matchAll(/三元课程/gu)) {
      const idx = match.index ?? 0;
      const start = Math.max(0, idx - 24);
      const end = Math.min(maskedLine.length, idx + 40);
      hits.push(`line ${index + 1}: ...${maskedLine.slice(start, end).trim()}...`);
    }
  });
  return hits;
}

export function extractAllStringUrls(value, out = []) {
  if (typeof value === "string") {
    if (/^\s*https?:\/\//iu.test(value)) {
      out.push(value);
      return out;
    }
    const matches = value.match(/[\u4e00-\u9fff]?https?:\/\/[^\s"'<>]+(?:\s+[\u2010-\u2015\u2212-][^\s"'<>]+)*/giu);
    if (matches) {
      for (const m of matches) {
        out.push(m);
      }
    }
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) extractAllStringUrls(item, out);
    return out;
  }
  if (value && typeof value === "object") {
    for (const val of Object.values(value)) extractAllStringUrls(val, out);
  }
  return out;
}

export function collectCurriculumText(curriculum) {
  const chunks = [];
  const walk = (node) => {
    if (typeof node === "string") {
      chunks.push(node);
    } else if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === "object") {
      if (typeof node.classType === "string" && typeof node.ratio === "string") {
        chunks.push(`${node.classType}${node.ratio}`);
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(curriculum);
  return chunks.join("\n");
}

export function findCurriculumDimension(curriculum, expected) {
  const dims = curriculum?.dimensions;
  if (!Array.isArray(dims)) return undefined;
  return dims.find(
    (d) =>
      (d.module ?? d.key) === expected.key ||
      (d.title ?? d.label) === expected.label
  );
}

export function makeBirthDateForMonths(months, referenceDate = new Date()) {
  const ref = new Date(referenceDate);
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth();
  const day = Math.min(ref.getUTCDate(), 28);
  return new Date(Date.UTC(year, month - months, day)).toISOString().slice(0, 10);
}

export async function makeSyntheticParentScope({
  userId = "e2e-parent-1",
  institutionId = "e2e-inst-1",
  role = "家长",
  accountKind = "normal",
  children = [{ id: "e2e-child-1", months: 18, parentUserId: "e2e-parent-1" }],
  referenceDate = new Date(),
} = {}) {
  const { getSessionScope } = await requireModule("@/lib/server/session-scope");
  const { emptyInstitutionSnapshot } = await requireModule("@/lib/persistence/bootstrap");
  const snapshot = emptyInstitutionSnapshot(referenceDate.toISOString());
  snapshot.children = children.map((c, idx) => ({
    id: c.id,
    name: c.name ?? `合成儿童-${idx + 1}`,
    institutionId: c.institutionId ?? institutionId,
    birthDate: c.birthDate ?? makeBirthDateForMonths(c.months ?? 18, referenceDate),
    gender: "女",
    allergies: [],
    heightCm: 0,
    weightKg: 0,
    guardians: [],
    className: "七元测试班",
    specialNotes: "",
    avatar: "C",
    parentUserId: c.parentUserId ?? userId,
  }));
  const ownChildIds = children
    .filter((c) => (c.parentUserId ?? userId) === userId)
    .map((c) => c.id);
  const user = {
    id: userId,
    name: "七元测试家长",
    avatar: "P",
    role,
    institutionId,
    childIds: ownChildIds,
    accountKind,
  };
  return getSessionScope(user, {
    load: async () => structuredClone(snapshot),
    save: async () => {},
  });
}

export function createMockParentCourseDb(seed = {}) {
  const state = {
    catalog: [...(seed.catalog ?? [])],
    events: [...(seed.events ?? [])],
    jobs: [...(seed.jobs ?? [])],
    semanticCache: [...(seed.semanticCache ?? [])],
    users: [...(seed.users ?? [])],
    nextEventSeq: seed.nextEventSeq ?? 1,
    queries: [],
  };

  const executeSql = async (sql, values = []) => {
    const normalized = sql.replace(/\s+/gu, " ").trim();
    state.queries.push({ sql: normalized, values });

    if (/^SELECT course_id, course_json FROM parent_course_catalog/iu.test(normalized)) {
      return [
        state.catalog.map((r) => ({
          course_id: r.course_id,
          course_json: r.course_json,
        })),
      ];
    }

    if (/^INSERT INTO parent_course_catalog/iu.test(normalized)) {
      const [course_id, catalog_version, course_json] = values;
      const idx = state.catalog.findIndex((r) => r.course_id === course_id);
      const row = {
        course_id,
        catalog_version,
        course_json,
        updated_at: new Date(),
      };
      if (idx >= 0) state.catalog[idx] = row;
      else state.catalog.push(row);
      return [{ affectedRows: 1 }];
    }

    if (/^SELECT event_json, created_at FROM parent_course_learning_events/iu.test(normalized)) {
      const [institutionId, userId, childId] = values;
      const rows = state.events
        .filter(
          (e) =>
            e.institution_id === institutionId &&
            e.user_id === userId &&
            e.child_id === childId
        )
        .sort((a, b) => b.event_sequence - a.event_sequence)
        .slice(0, 200)
        .map((e) => ({ event_json: e.event_json, created_at: e.created_at }));
      return [rows];
    }

    if (/^INSERT IGNORE INTO parent_course_learning_events/iu.test(normalized)) {
      const [
        event_id,
        institution_id,
        user_id,
        child_id,
        request_id,
        course_id,
        course_version,
        event_type,
        event_json,
      ] = values;
      const dup = state.events.some(
        (e) =>
          e.institution_id === institution_id &&
          e.user_id === user_id &&
          e.request_id === request_id
      );
      if (dup) return [{ affectedRows: 0 }];
      state.events.push({
        event_id,
        event_sequence: state.nextEventSeq++,
        institution_id,
        user_id,
        child_id,
        request_id,
        course_id,
        course_version,
        event_type,
        event_json,
        created_at: new Date(),
      });
      return [{ affectedRows: 1 }];
    }

    if (/^SELECT child_id, event_json FROM parent_course_learning_events/iu.test(normalized)) {
      const [institutionId, userId, requestId] = values;
      const rows = state.events
        .filter(
          (e) =>
            e.institution_id === institutionId &&
            e.user_id === userId &&
            e.request_id === requestId
        )
        .map((e) => ({ child_id: e.child_id, event_json: e.event_json }));
      return [rows];
    }

    if (/^SELECT id FROM app_users WHERE id=\? AND institution_id=\?/iu.test(normalized)) {
      const [userId, institutionId] = values;
      const rows = state.users
        .filter((u) => u.id === userId && u.institution_id === institutionId)
        .map((u) => ({ id: u.id }));
      return [rows];
    }

    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE job_id=\? AND institution_id=\? AND user_id=\?/iu.test(normalized)) {
      const [jobId, institutionId, userId] = values;
      const rows = state.jobs.filter(
        (j) => j.job_id === jobId && j.institution_id === institutionId && j.user_id === userId
      );
      return [rows];
    }

    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE institution_id=\? AND user_id=\? AND request_id=\?/iu.test(normalized)) {
      const [institutionId, userId, requestId] = values;
      const rows = state.jobs.filter(
        (j) => j.institution_id === institutionId && j.user_id === userId && j.request_id === requestId
      );
      return [rows];
    }

    if (/^SELECT \* FROM parent_course_recommendation_jobs WHERE institution_id=\? AND user_id=\? AND child_id=\? AND cache_key=\?/iu.test(normalized)) {
      const [institutionId, userId, childId, cacheKey] = values;
      const now = Date.now();
      const rows = state.jobs
        .filter(
          (j) =>
            j.institution_id === institutionId &&
            j.user_id === userId &&
            j.child_id === childId &&
            j.cache_key === cacheKey &&
            ["pending", "running", "completed"].includes(j.status) &&
            new Date(j.expires_at).getTime() > now
        )
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 1);
      return [rows];
    }

    if (/^SELECT result_json FROM parent_course_recommendation_jobs/iu.test(normalized)) {
      const [institutionId, userId, childId] = values;
      const rows = state.jobs
        .filter(
          (j) =>
            j.institution_id === institutionId &&
            j.user_id === userId &&
            j.child_id === childId &&
            j.status === "completed"
        )
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 1)
        .map((j) => ({ result_json: j.result_json }));
      return [rows];
    }

    if (/^INSERT INTO parent_course_recommendation_jobs/iu.test(normalized)) {
      const [job_id, institution_id, user_id, child_id, request_id, cache_key, input_json, expires_at] = values;
      state.jobs.push({
        job_id,
        institution_id,
        user_id,
        child_id,
        request_id,
        cache_key,
        status: "pending",
        input_json,
        result_json: null,
        error_text: null,
        created_at: new Date(),
        updated_at: new Date(),
        expires_at,
      });
      return [{ affectedRows: 1 }];
    }

    if (/^UPDATE parent_course_recommendation_jobs SET status='unknown'/iu.test(normalized)) {
      const [jobId] = values;
      const cutoff = Date.now() - 5 * 60 * 1000;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.status === "running" && new Date(j.updated_at).getTime() < cutoff) {
          j.status = "unknown";
          j.error_text = "任务中断且上游结果未知，请确认后重新生成。";
          j.updated_at = new Date();
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }

    if (/^UPDATE parent_course_recommendation_jobs SET status='running'/iu.test(normalized)) {
      const [jobId, institutionId, userId] = values;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (
          j.job_id === jobId &&
          j.institution_id === institutionId &&
          j.user_id === userId &&
          j.status === "pending"
        ) {
          j.status = "running";
          j.updated_at = new Date();
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }

    if (/^UPDATE parent_course_recommendation_jobs SET status='completed'/iu.test(normalized)) {
      const [result_json, jobId] = values;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.status === "running") {
          j.status = "completed";
          j.result_json = result_json;
          j.error_text = null;
          j.updated_at = new Date();
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }

    if (/^UPDATE parent_course_recommendation_jobs SET status=\?,error_text=\?/iu.test(normalized)) {
      const [status, error_text, jobId] = values;
      let affectedRows = 0;
      for (const j of state.jobs) {
        if (j.job_id === jobId && j.status === "running") {
          j.status = status;
          j.error_text = error_text;
          j.updated_at = new Date();
          affectedRows++;
        }
      }
      return [{ affectedRows }];
    }

    if (/^SELECT model_identity,dimensions,vectors_json FROM parent_course_semantic_cache/iu.test(normalized)) {
      const [cacheKey] = values;
      const now = Date.now();
      const rows = state.semanticCache.filter(
        (c) => c.cache_key === cacheKey && new Date(c.expires_at).getTime() > now
      );
      return [rows];
    }

    if (/^INSERT INTO parent_course_semantic_cache/iu.test(normalized)) {
      const [cache_key, model_identity, dimensions, vectors_json, expires_at] = values;
      const idx = state.semanticCache.findIndex((c) => c.cache_key === cache_key);
      const row = { cache_key, model_identity, dimensions, vectors_json, expires_at };
      if (idx >= 0) state.semanticCache[idx] = row;
      else state.semanticCache.push(row);
      return [{ affectedRows: 1 }];
    }

    if (/^DELETE FROM parent_course_semantic_cache WHERE cache_key=\?/iu.test(normalized)) {
      const [cacheKey] = values;
      const before = state.semanticCache.length;
      state.semanticCache = state.semanticCache.filter((c) => c.cache_key !== cacheKey);
      return [{ affectedRows: before - state.semanticCache.length }];
    }

    throw new Error(`MockParentCourseDb: unhandled SQL: ${normalized}`);
  };

  const pool = {
    execute: executeSql,
    async getConnection() {
      return {
        async beginTransaction() {},
        execute: executeSql,
        async commit() {},
        async rollback() {},
        release() {},
      };
    },
  };

  return { state, pool };
}

export async function withMockedParentCourseDb(seed, fn) {
  const { state, pool } = createMockParentCourseDb(seed);
  const prevPool = globalThis.__smartChildcareDbPool;
  globalThis.__smartChildcareDbPool = pool;
  try {
    return await fn(state);
  } finally {
    if (prevPool === undefined) delete globalThis.__smartChildcareDbPool;
    else globalThis.__smartChildcareDbPool = prevPool;
  }
}

export async function withMockedMaasAndFetch({ chatGoals, embeddingDim = 4, bilibiliDurations = {} } = {}, fn) {
  const envKeys = [
    "AI_PROVIDER",
    "AI_API_KEY",
    "AI_BASE_URL",
    "AI_SERVICE_UNAVAILABLE",
    "AI_TEXT_MODEL",
    "AI_EMBEDDING_MODEL",
  ];
  const prevEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
  const prevFetch = globalThis.fetch;

  process.env.AI_PROVIDER = "maas";
  process.env.AI_API_KEY = "e2e-mock-maas-key";
  process.env.AI_BASE_URL = "http://127.0.0.1:9/compatible-mode/v1";
  process.env.AI_SERVICE_UNAVAILABLE = "0";
  process.env.AI_TEXT_MODEL = "e2e-mock-text-model";
  process.env.AI_EMBEDDING_MODEL = "e2e-mock-embedding-model";

  const fetchLog = [];
  globalThis.fetch = async (url, init) => {
    const href = String(url);
    fetchLog.push({ url: href, method: init?.method ?? "GET", body: init?.body ? String(init.body) : null });

    if (href.includes("api.bilibili.com/x/web-interface/view")) {
      const bvid = new URL(href).searchParams.get("bvid") || "";
      const duration = bilibiliDurations[bvid] ?? 120;
      return new Response(
        JSON.stringify({
          code: 0,
          data: {
            title: `Mocked Bilibili ${bvid}`,
            owner: { name: "MockAuthor" },
            duration,
            rights: { pay: 0, arc_pay: 0 },
            pages: [{ part: `Part 1 (${bvid})`, duration }],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (href.endsWith("/chat/completions")) {
      const parsed = init?.body ? JSON.parse(String(init.body)) : {};
      const userMsg = parsed.messages?.find((m) => m.role === "user")?.content || "{}";
      const parsedUser = JSON.parse(userMsg);
      const allowed = Array.isArray(parsedUser.allowedGoals) ? parsedUser.allowedGoals : [];
      const chosenGoals =
        chatGoals && chatGoals.length
          ? chatGoals.filter((g) => allowed.includes(g))
          : allowed.slice(0, 2);
      const finalGoals = chosenGoals.length ? chosenGoals : allowed.slice(0, 1);
      return new Response(
        JSON.stringify({
          model: process.env.AI_TEXT_MODEL,
          choices: [
            {
              message: {
                content: JSON.stringify({
                  goals: finalGoals,
                  reason: "Mocked recommendation aligned with child age and allowed goals.",
                }),
              },
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (href.endsWith("/embeddings")) {
      const parsed = init?.body ? JSON.parse(String(init.body)) : {};
      const inputs = Array.isArray(parsed.input) ? parsed.input : [String(parsed.input || "")];
      const data = inputs.map((text, index) => {
        const vec = Array.from({ length: embeddingDim }, (_, d) =>
          Math.sin((index + 1) * (d + 1) + String(text).length * 0.13) + 1.5
        );
        return { index, embedding: vec };
      });
      return new Response(
        JSON.stringify({
          model: process.env.AI_EMBEDDING_MODEL,
          data,
          usage: { prompt_tokens: 10, total_tokens: 10 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    throw new Error(`Mocked fetch blocked unexpected external request: ${href}`);
  };

  try {
    return await fn(fetchLog);
  } finally {
    globalThis.fetch = prevFetch;
    for (const k of envKeys) {
      if (prevEnv[k] === undefined) delete process.env[k];
      else process.env[k] = prevEnv[k];
    }
  }
}
