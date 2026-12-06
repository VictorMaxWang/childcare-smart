import { SEVEN_DOMAIN_CURRICULUM } from "./curriculum";
import type {
  CareCourse,
  CourseModule,
  CourseVideoRef,
  CurriculumExternalLink,
  CurriculumVideoLink,
} from "./types";

export const COURSE_CATALOG_VERSION = "care-seven-domains-20261206-v1";

const ALLOWED_EXTERNAL_HOSTS = new Set([
  "nhc.gov.cn",
  "www.nhc.gov.cn",
  "www.gov.cn",
  "higher.smartedu.cn",
  "pz.harvard.edu",
  "cce.hk.edu.tw",
  "pdf.hanspub.org",
  "www.cjsh.org.cn",
  "qikan.cqvip.com",
  "www.bilibili.com",
  "b23.tv",
]);

const HAS_INVALID_URL_CHARS = /[\s\u0000-\u001f\u007f\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\u2010-\u2015\u2212\ufeff]/u;

export function safeBilibiliUrl(value: string): string | null {
  if (typeof value !== "string" || !value || HAS_INVALID_URL_CHARS.test(value)) {
    return null;
  }
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "www.bilibili.com" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      !/^\/video\/BV[0-9A-Za-z]{10}\/?$/.test(url.pathname)
    ) {
      return null;
    }
    const keys = [...url.searchParams.keys()];
    if (keys.some((key) => key !== "p") || url.searchParams.getAll("p").length > 1) return null;
    const part = url.searchParams.get("p");
    if (part !== null && !/^[1-9]\d{0,3}$/.test(part)) return null;
    return `https://www.bilibili.com${url.pathname.replace(/\/$/, "")}/${part ? `?p=${part}` : ""}`;
  } catch {
    return null;
  }
}

export function safeExternalUrl(value: string): string | null {
  if (typeof value !== "string" || !value || HAS_INVALID_URL_CHARS.test(value)) {
    return null;
  }
  try {
    const url = new URL(value);
    if (url.username || url.password || url.port) return null;
    if (!ALLOWED_EXTERNAL_HOSTS.has(url.hostname)) return null;
    if (url.hostname === "www.bilibili.com") {
      return safeBilibiliUrl(value);
    }
    if (url.hostname === "b23.tv") {
      if (url.protocol !== "https:" || !/^\/[0-9A-Za-z]+$/.test(url.pathname) || url.search || url.hash) {
        return null;
      }
      return url.toString();
    }
    if (url.hostname === "www.cjsh.org.cn") {
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    } else if (url.protocol !== "https:") {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function sanitizeExternalUrl(value: string): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .trim()
    .replace(/[\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, "")
    .replace(/[\u2010-\u2015\u2212]/gu, "-")
    .replace(/\s+/gu, "");
  return safeExternalUrl(cleaned);
}

const dimensionMeta = (module: CourseModule) => {
  const dimension = SEVEN_DOMAIN_CURRICULUM.dimensions.find((item) => item.module === module);
  if (!dimension) {
    throw new Error(`Missing curriculum dimension for module: ${module}`);
  }
  return dimension;
};

const verifiedVideo = (
  url: string,
  title: string,
  author: string,
  durationSeconds: number,
  verifiedAt: string,
  discoveredAt = "2026-10-31T07:45:00.000Z",
): CourseVideoRef => ({
  url,
  title,
  author,
  durationSeconds,
  discoveredAt,
  verifiedAt,
  verificationStatus: "verified",
  evidence: "已通过B站公开接口核验标题、作者、免费状态及当前分P时长；仅提供外链，不转载视频。",
});

const referenceVideosFor = (module: CourseModule, onlyRecommendableFalse = true): CurriculumVideoLink[] => {
  const videos = dimensionMeta(module).videoLinks;
  return onlyRecommendableFalse ? videos.filter((item) => !item.recommendable) : videos;
};

const referenceLinksFor = (module: CourseModule): CurriculumExternalLink[] =>
  dimensionMeta(module).externalLinks;

// 微课为本项目原创内容；推荐视频与参考视频均为补充外链，不暗示作者合作或授权转载。
export const CARE_COURSES: CareCourse[] = [
  {
    id: "nutrition-signals",
    version: "2",
    module: "nutrition",
    title: "看懂饥饿与吃饱信号",
    summary: "用观察和回应代替催促，记录孩子的进食表现。",
    ageBand: "0—36个月",
    minAgeMonths: 0,
    maxAgeMonths: 36,
    tags: ["回应喂养", "饱饿信号", "进食观察"],
    curriculumDimensionOrder: 2,
    multipleIntelligences: ["自然观察", "肢体—动觉（感官操作通道）"],
    subModuleLegacyLabel: "原三元：营养",
    recommendable: true,
    goals: ["回应喂养", "进食观察"],
    purpose: "explain",
    estimatedMinutes: 3,
    cards: [
      {
        title: "先观察",
        body: "留意孩子主动寻食、张口、转头或停止进食的表现；同一个孩子每天的进食节奏也会不同。",
      },
      {
        title: "温和回应",
        body: "提供安静、有人陪伴的进食环境，不用追喂、强迫或奖励来替代饥饱信号。",
      },
    ],
    question: {
      prompt: "孩子转头、停止张口时，先怎样做？",
      choices: ["加快速度再喂几口", "暂停并观察是否已经吃饱", "用屏幕转移注意后继续喂"],
      answer: 1,
      explanation: "先暂停并观察，比强迫完成固定份量更能尊重孩子的感受。",
    },
    practice: "下一次进食时记录一个寻食信号和一个停止信号，向老师反馈观察到的事实。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV13X4y1u7VE/?p=1",
      "科普_母乳喂养那些事",
      "晶晶疯爱演员陈晓",
      101,
      "2026-12-06T06:06:23.431Z",
    ),
    referenceVideos: referenceVideosFor("nutrition"),
    referenceLinks: referenceLinksFor("nutrition"),
  },
  {
    id: "nutrition-first-food",
    version: "2",
    module: "nutrition",
    title: "辅食起步：一次观察一种变化",
    summary: "围绕合适的辅食时机、质地和观察记录建立家庭与园所一致做法。",
    ageBand: "6—12个月",
    minAgeMonths: 6,
    maxAgeMonths: 12,
    tags: ["辅食添加", "营养保育照护", "进食观察"],
    curriculumDimensionOrder: 2,
    multipleIntelligences: ["自然观察", "肢体—动觉（感官操作通道）"],
    subModuleLegacyLabel: "原三元：营养",
    recommendable: true,
    goals: ["辅食添加", "进食观察"],
    purpose: "demonstrate",
    estimatedMinutes: 4,
    cards: [
      {
        title: "准备与沟通",
        body: "开始辅食前与日常照护者沟通喂养安排；特殊喂养与过敏问题按儿童保健专业建议处理。",
      },
      {
        title: "看见变化",
        body: "记录尝试的食物、适合的质地以及孩子的接受情况；出现不适时停止尝试并及时寻求专业帮助。",
      },
    ],
    question: {
      prompt: "向老师反馈新食物尝试，哪项最有帮助？",
      choices: ["只说吃得不好", "记录食物、质地、接受情况和不适表现", "只记录是否吃完"],
      answer: 1,
      explanation: "具体事实有助于家庭与老师协调，不应只以吃完多少评价。",
    },
    practice: "和老师核对最近一次新食物尝试，补充食物、质地和反应三项信息。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV13X4y1u7VE/?p=2",
      "科普_什么时候给宝宝添加辅食",
      "晶晶疯爱演员陈晓",
      102,
      "2026-12-06T06:06:23.431Z",
    ),
    referenceVideos: referenceVideosFor("nutrition"),
    referenceLinks: referenceLinksFor("nutrition"),
  },
  {
    id: "nutrition-texture",
    version: "2",
    module: "nutrition",
    title: "从细腻到多样：观察咀嚼与自主进食",
    summary: "根据孩子的进食表现调整质地与餐具支持，培养进餐行为习惯。",
    ageBand: "6—36个月",
    minAgeMonths: 6,
    maxAgeMonths: 36,
    tags: ["食物质地", "自主进食", "饮食行为养成"],
    curriculumDimensionOrder: 2,
    multipleIntelligences: ["自然观察", "肢体—动觉（感官操作通道）"],
    subModuleLegacyLabel: "原三元：营养",
    recommendable: true,
    goals: ["食物质地", "自主进食"],
    purpose: "practice",
    estimatedMinutes: 4,
    cards: [
      {
        title: "循序渐进",
        body: "质地变化结合孩子的发育与接受情况，食物大小和软硬要安全，成人全程近距离照护。",
      },
      {
        title: "给尝试留空间",
        body: "允许孩子在安全条件下练习使用餐具，记录需要帮助的环节，而不是把弄脏当作失败。",
      },
    ],
    question: {
      prompt: "孩子自主用勺常洒出食物，应怎样支持？",
      choices: ["以后不再让孩子尝试", "提供适合餐具和小份食物并陪伴练习", "要求立刻独立吃完"],
      answer: 1,
      explanation: "安全的小步尝试可以帮助成人观察孩子的能力与需要。",
    },
    practice: "选择一次熟悉的进食环节，让孩子完成一个力所能及的小动作并记录。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1wQ1sB9EGQ/",
      "按月龄调整辅食粗细，观察咀嚼能力",
      "惠州市第二妇幼保健院",
      44,
      "2026-12-06T06:06:25.293Z",
    ),
    referenceVideos: referenceVideosFor("nutrition"),
    referenceLinks: referenceLinksFor("nutrition"),
  },
  {
    id: "psychology-attachment",
    version: "2",
    module: "psychology",
    title: "用稳定回应建立安全感",
    summary: "认识依恋需要，把稳定、积极的回应变成日常可以执行的小行动。",
    ageBand: "0—36个月",
    minAgeMonths: 0,
    maxAgeMonths: 36,
    tags: ["安全依恋", "情绪回应", "自我意识与安全感"],
    curriculumDimensionOrder: 3,
    multipleIntelligences: ["人际", "内省"],
    subModuleLegacyLabel: "原三元：心理",
    recommendable: true,
    goals: ["安全依恋", "情绪回应"],
    purpose: "explain",
    estimatedMinutes: 3,
    cards: [
      {
        title: "回应比猜测重要",
        body: "靠近、轻声说话并观察孩子的反应，了解此刻是需要休息、陪伴还是减少刺激。",
      },
      {
        title: "保持可预期",
        body: "与老师沟通常用的安抚方式，建立熟悉的交接和睡前顺序；尊重离别仪式，缓解分离焦虑。",
      },
    ],
    question: {
      prompt: "孩子哭泣时，更合适的第一步是？",
      choices: ["先靠近观察并温和回应", "认定孩子故意捣乱", "用突然的强刺激逗笑"],
      answer: 0,
      explanation: "先观察和回应有助于理解需要，不能只根据哭泣给孩子贴标签。",
    },
    practice: "记录一种孩子容易接受的安抚方式，与老师共享适用情境。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1MT4y1i7Xn/",
      "宝宝是如何形成依恋的？科学了解依恋形成的关键阶段",
      "稚桥教育",
      232,
      "2026-12-06T06:06:26.982Z",
    ),
    referenceVideos: referenceVideosFor("psychology"),
    referenceLinks: referenceLinksFor("psychology"),
  },
  {
    id: "psychology-response",
    version: "2",
    module: "psychology",
    title: "接住情绪，再表达需要",
    summary: "用简短语言描述事实和感受，帮助婴幼儿识别和接纳情绪。",
    ageBand: "12—36个月",
    minAgeMonths: 12,
    maxAgeMonths: 36,
    tags: ["情绪回应", "亲子沟通", "情绪感知与调节"],
    curriculumDimensionOrder: 3,
    multipleIntelligences: ["人际", "内省"],
    subModuleLegacyLabel: "原三元：心理",
    recommendable: true,
    goals: ["情绪回应", "亲子沟通"],
    purpose: "demonstrate",
    estimatedMinutes: 3,
    cards: [
      {
        title: "描述而不评判",
        body: "可以说“你还想继续玩，收起来有点难过”，再给出清晰而简短的下一步。",
      },
      {
        title: "一项小选择",
        body: "在安全边界内提供两个可执行选择，允许孩子用动作或简短语言回应。",
      },
    ],
    question: {
      prompt: "结束游戏时孩子难过，哪句话更适合？",
      choices: ["不许哭", "你还想玩；我们先收这个，还是先收那个？", "再哭就不要你"],
      answer: 1,
      explanation: "承认感受并给出有限选择，可以同时保留陪伴与边界。",
    },
    practice: "今天用一次“描述感受＋两个小选择”，记录孩子的实际回应。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1vcNa68EmW/?p=1",
      "9件日常小事悄悄伤害宝宝感情（中配版）",
      "香蕉配音君",
      650,
      "2026-12-06T06:06:28.619Z",
    ),
    referenceVideos: referenceVideosFor("psychology"),
    referenceLinks: referenceLinksFor("psychology"),
  },
  {
    id: "psychology-peers",
    version: "2",
    module: "psychology",
    title: "同伴冲突：先保护，再练习轮流",
    summary: "关注2—3岁幼儿的社会交往与冲突协商，不急于给孩子定性。",
    ageBand: "24—36个月",
    minAgeMonths: 24,
    maxAgeMonths: 36,
    tags: ["同伴交往", "规则启蒙", "社会交往能力"],
    curriculumDimensionOrder: 3,
    multipleIntelligences: ["人际", "内省"],
    subModuleLegacyLabel: "原三元：心理",
    recommendable: true,
    goals: ["同伴交往", "亲子沟通"],
    purpose: "practice",
    estimatedMinutes: 4,
    cards: [
      {
        title: "先保证安全",
        body: "成人及时阻止推打等危险行为，平静描述双方的需要，避免当众贴“坏孩子”标签。",
      },
      {
        title: "练习一个动作",
        body: "用成人示范支持等待、轮流或请求帮助；把成功的一小步记录给老师。",
      },
    ],
    question: {
      prompt: "两个孩子争抢玩具时，应先做什么？",
      choices: ["先评判谁是坏孩子", "确保安全，描述需要并帮助轮流", "任由推打直到自己解决"],
      answer: 1,
      explanation: "安全和成人支持优先，再逐步练习适合年龄的交往方法。",
    },
    practice: "和老师商定一句一致的轮流提示语，在家庭中练习并反馈。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1S1421d77j/",
      "浅谈幼儿冲突及指导策略（1）",
      "基础教育科研入门",
      134,
      "2026-12-06T06:06:30.203Z",
    ),
    referenceVideos: referenceVideosFor("psychology"),
    referenceLinks: referenceLinksFor("psychology"),
  },
  {
    id: "psychology-emotion-micro",
    version: "2",
    module: "psychology",
    title: "幼儿情绪管理：命名感受与温和安抚",
    summary: "识别开心、生气、难过、害怕等基础情绪，在安全边界内练习情绪调节。",
    ageBand: "12—36个月",
    minAgeMonths: 12,
    maxAgeMonths: 36,
    tags: ["情绪感知与调节", "生活适应与心理支持", "家庭微课"],
    curriculumDimensionOrder: 3,
    multipleIntelligences: ["人际", "内省"],
    subModuleLegacyLabel: "原三元：心理",
    recommendable: true,
    goals: ["情绪回应", "规则与品格启蒙"],
    purpose: "explain",
    estimatedMinutes: 5,
    cards: [
      {
        title: "先命名再安抚",
        body: "用简短词语帮孩子认出“生气”“害怕”或“难过”，让情绪变得可以被理解、被接纳。",
      },
      {
        title: "可操作的宣泄角",
        body: "提供抱枕、深呼吸吹羽毛或情绪签到游戏等温和宣泄方式，不嘲笑也不压制负面情绪。",
      },
    ],
    question: {
      prompt: "面对孩子因搭积木倒塌而大哭，哪种陪伴更有助于情绪调节？",
      choices: ["指责孩子太娇气", "帮孩子说出沮丧感受并一起休息片刻再决定是否重搭", "立刻替孩子搭好不让孩子动手"],
      answer: 1,
      explanation: "先接纳和命名情绪，再温和引导恢复，有助于建立挫折耐受与自我调节能力。",
    },
    practice: "准备一个“情绪小角落”或安抚抱枕，记录一次孩子通过命名情绪后平静下来的过程。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV14v4y137ke/",
      "家庭教育指导微课《幼儿情绪管理》",
      "临界值工作室",
      312,
      "2026-12-06T06:06:46.396Z",
      "2026-12-06T06:06:46.396Z",
    ),
    referenceVideos: referenceVideosFor("psychology"),
    referenceLinks: referenceLinksFor("psychology"),
  },
  {
    id: "movement-floor",
    version: "2",
    module: "movement",
    title: "安全地面上的自主探索与感统游戏",
    summary: "准备安全地面与触觉前庭材料，支持孩子按自己的节奏活动。",
    ageBand: "12—36个月",
    minAgeMonths: 12,
    maxAgeMonths: 36,
    tags: ["自主探索", "感觉统合活动", "运动安全"],
    curriculumDimensionOrder: 1,
    multipleIntelligences: ["肢体—动觉"],
    subModuleLegacyLabel: "原三元：体育",
    recommendable: true,
    goals: ["自主探索", "运动安全"],
    purpose: "explain",
    estimatedMinutes: 3,
    cards: [
      {
        title: "环境先行",
        body: "清理小物件、尖角和绊倒风险，在稳定地面上成人近距离陪伴；不安排腾空、倒置或强拉肢体动作。",
      },
      {
        title: "看孩子信号",
        body: "活动中观察呼吸、表情和疲劳表现，结合前庭、触觉与本体觉体验，不强迫完成未准备好的姿势。",
      },
    ],
    question: {
      prompt: "孩子出现疲劳或不愿继续时，应如何处理？",
      choices: ["坚持练到规定次数", "暂停、休息并观察", "增加动作难度"],
      answer: 1,
      explanation: "观察孩子的舒适程度比完成固定次数更重要。",
    },
    practice: "检查一处日常活动空间，移除一个风险点并与老师分享。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1UMQiB5Eay/",
      "1-3岁亲子感统游戏合集来啦，赶紧带宝宝练起来",
      "暖暖婴护心",
      41,
      "2026-12-06T06:06:32.070Z",
    ),
    referenceVideos: referenceVideosFor("movement"),
    referenceLinks: referenceLinksFor("movement"),
  },
  {
    id: "movement-family",
    version: "2",
    module: "movement",
    title: "不比速度的亲子大运动游戏",
    summary: "以陪伴和尝试为目标，让无道具大运动成为愉快亲子互动。",
    ageBand: "18—36个月",
    minAgeMonths: 18,
    maxAgeMonths: 36,
    tags: ["亲子运动", "大运动发展", "动作协调"],
    curriculumDimensionOrder: 1,
    multipleIntelligences: ["肢体—动觉"],
    subModuleLegacyLabel: "原三元：体育",
    recommendable: true,
    goals: ["亲子运动", "动作协调"],
    purpose: "demonstrate",
    estimatedMinutes: 4,
    cards: [
      {
        title: "动作要合适",
        body: "从孩子已经能完成的走、蹲、爬、跨开始，减少等待与竞争，成人示范一个简单动作。",
      },
      {
        title: "及时调整",
        body: "观察兴趣、疲劳和冷热感受，降低难度或暂停，记录孩子愿意重复的游戏。",
      },
    ],
    question: {
      prompt: "孩子还不能完成示范动作时，怎样做？",
      choices: ["与同龄孩子比较", "降低难度，支持已经能完成的一小步", "强拉着完成"],
      answer: 1,
      explanation: "适合能力的小步尝试更利于愉快参与。",
    },
    practice: "和孩子选一个熟悉动作，玩两分钟并记录最喜欢的环节。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1Yf4y1u7c2/",
      "不用道具的大运动游戏",
      "hakuna007",
      63,
      "2026-12-06T06:06:33.724Z",
    ),
    referenceVideos: referenceVideosFor("movement"),
    referenceLinks: referenceLinksFor("movement"),
  },
  {
    id: "movement-coordination",
    version: "2",
    module: "movement",
    title: "把协调与听指令游戏融入日常",
    summary: "从走、停、取放等日常动作中观察协调与动静交替表现。",
    ageBand: "12—36个月",
    minAgeMonths: 12,
    maxAgeMonths: 36,
    tags: ["动作协调", "注意力与执行功能启蒙", "运动安全"],
    curriculumDimensionOrder: 1,
    multipleIntelligences: ["肢体—动觉"],
    subModuleLegacyLabel: "原三元：体育",
    recommendable: true,
    goals: ["动作协调", "运动安全"],
    purpose: "practice",
    estimatedMinutes: 4,
    cards: [
      {
        title: "日常就是机会",
        body: "利用安全的取放、听口令走停或滚球活动观察动作调整；道具必须足够大、稳定、没有吞咽风险。",
      },
      {
        title: "记录事实",
        body: "记录动作、所需帮助和孩子感受；只把“动作带认知”作为活动设计思路，不作0—3岁效果承诺。",
      },
    ],
    question: {
      prompt: "哪一种运动反馈更具体？",
      choices: ["协调很差", "滚球时愿意等一下，需要成人提示方向", "比别的孩子落后"],
      answer: 1,
      explanation: "具体的动作和帮助信息便于家园协作。",
    },
    practice: "安排一次短滚球游戏，记录一个自主动作和一个需要帮助的环节。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV1UMQiB5Eay/",
      "1-3岁亲子感统游戏合集来啦，赶紧带宝宝练起来",
      "暖暖婴护心",
      41,
      "2026-12-06T06:06:32.070Z",
    ),
    referenceVideos: referenceVideosFor("movement"),
    referenceLinks: referenceLinksFor("movement"),
  },
  {
    id: "language-enlightenment",
    version: "2",
    module: "language",
    title: "0—2岁语言启蒙：母语倾听与分阶段引导",
    summary: "在日常互动中积累母语倾听与开口表达，不设识字、背诵与强制输出目标。",
    ageBand: "0—24个月",
    minAgeMonths: 0,
    maxAgeMonths: 24,
    tags: ["母语倾听与理解", "母语口语表达", "非语言沟通"],
    curriculumDimensionOrder: 5,
    multipleIntelligences: ["语言"],
    recommendable: true,
    goals: ["母语倾听", "亲子沟通"],
    purpose: "explain",
    estimatedMinutes: 8,
    cards: [
      {
        title: "回应牙牙学语与手势",
        body: "面对婴幼儿的眼神、指点、手势和咿呀发声及时用清晰、放慢语速的母语回应，把日常动作说出来。",
      },
      {
        title: "守住母语优先边界",
        body: "母语发展是本维度第一任务；不抢话、不催促重复背诵，给孩子留出听懂和回应的停顿时间。",
      },
    ],
    question: {
      prompt: "1岁左右宝宝用手指着水杯发出“嗯嗯”声时，家长更合适的做法是？",
      choices: ["要求宝宝先完整说出“我要喝水”才给水", "先回应需求并温和示范“宝宝想喝水，我们来拿水杯”", "立即播放双语认字视频代替互动"],
      answer: 1,
      explanation: "先接住非语言与发声信号并给出自然母语示范，能保护表达意愿并积累词汇。",
    },
    practice: "今天在换尿布或散步时，跟随孩子视线用短句描述2件正在发生的小事，记录孩子的眼神或声音回应。",
    video: verifiedVideo(
      "https://www.bilibili.com/video/BV14c411N7RL/",
      "0-2岁语言启蒙各阶段引导关键全收录！",
      "盆栽麻麻",
      494,
      "2026-12-06T06:06:51.214Z",
      "2026-12-06T06:06:51.214Z",
    ),
    referenceLinks: referenceLinksFor("language"),
  },
  {
    id: "movement-infant-floor",
    version: "2",
    module: "movement",
    title: "0—1岁地板自由活动与精细抓握支持",
    summary: "在安全地板空间支持俯卧抬头、翻身爬行与抓握捏取，不打断自主动作探索。",
    ageBand: "0—12个月",
    minAgeMonths: 0,
    maxAgeMonths: 12,
    tags: ["大运动发展", "精细动作发展", "7—12个月"],
    curriculumDimensionOrder: 1,
    multipleIntelligences: ["肢体—动觉"],
    subModuleLegacyLabel: "原三元：体育",
    recommendable: false,
    goals: ["自主探索", "动作协调"],
    purpose: "practice",
    estimatedMinutes: 4,
    cards: [
      {
        title: "无约束地板探索",
        body: "清醒时多提供宽敞、硬实防滑的地板铺垫，支持俯卧抬头、翻身、爬行和扶站，减少长时间限制在学步车或座椅中。",
      },
      {
        title: "双手传递与抓握",
        body: "投放尺寸足够大、无吞咽风险的布球或木环，鼓励抓握、敲打和左右手传递。",
      },
    ],
    question: {
      prompt: "支持8个月婴儿大运动和精细动作发展，下列哪项更符合大纲原则？",
      choices: ["把孩子长时间固定在学步车里练习快走", "在安全地板铺垫上摆放大尺寸布球引导自主够取与爬行", "强行拉起双臂练习站立"],
      answer: 1,
      explanation: "无约束地板自由活动与安全抓握材料更符合尊重儿童与安全健康原则。",
    },
    practice: "布置一块干净软硬适中的地板探索区，记录宝宝今天主动翻身或够取物品的持续时长。",
    referenceVideos: referenceVideosFor("movement"),
    referenceLinks: referenceLinksFor("movement"),
  },
  {
    id: "nutrition-food-culture",
    version: "2",
    module: "nutrition",
    title: "五维食育体验：操作、感官与时令文化",
    summary: "结合认知、行为、操作、情感与文化五维模型开展亲子食育，药食同源只做体验不做诊疗。",
    ageBand: "13—36个月",
    minAgeMonths: 13,
    maxAgeMonths: 36,
    tags: ["食育操作技能", "饮食文化启蒙", "13—36个月"],
    curriculumDimensionOrder: 2,
    multipleIntelligences: ["自然观察", "肢体—动觉（感官操作通道）"],
    subModuleLegacyLabel: "原三元：营养",
    recommendable: false,
    goals: ["食育操作", "饮食文化"],
    purpose: "practice",
    estimatedMinutes: 5,
    cards: [
      {
        title: "小手参与备餐",
        body: "邀请1—3岁幼儿在成人看护下择菜叶、剥水煮蛋壳、揉小面团，用视觉、嗅觉和触觉认识食物来源。",
      },
      {
        title: "节气文化与安全边界",
        body: "借时令果蔬和餐桌礼仪培育感恩与惜粮习惯；涉及传统时令食材（药食同源）只做感官与文化体验，不做诊疗判断。",
      },
    ],
    question: {
      prompt: "在0—3岁食育活动中提到“药食同源”，正确的实施边界是什么？",
      choices: ["根据食育体验替代医生开具调理处方", "只做安全食材认知与生活体验，不做诊疗用途", "只讲营养成分表让孩子背诵"],
      answer: 1,
      explanation: "七元课程明确要求食育中的药食同源只做体验、不做诊疗，并强调可操作、可体验的五维食育。",
    },
    practice: "选一种当季蔬菜或剥蛋壳小任务，让孩子参与清洗或剥壳1分钟，观察并记录孩子的感官反应。",
    referenceVideos: referenceVideosFor("nutrition"),
    referenceLinks: referenceLinksFor("nutrition"),
  },
  {
    id: "cognition-sensory-permanence",
    version: "2",
    module: "cognition",
    title: "五感探索与物体恒存小游戏",
    summary: "通过可操作的实物与多感官躲猫猫体验认知世界，不以讲解与识记为主。",
    ageBand: "0—18个月",
    minAgeMonths: 0,
    maxAgeMonths: 18,
    tags: ["五感感官探索", "物体恒存", "7—12个月"],
    curriculumDimensionOrder: 4,
    multipleIntelligences: ["逻辑—数学", "空间", "自然观察"],
    recommendable: false,
    goals: ["感官探索", "基础概念"],
    purpose: "demonstrate",
    estimatedMinutes: 4,
    cards: [
      {
        title: "实物与五感入口",
        body: "用不同材质布块、温水、摇铃和色彩鲜明的大积木支持看、听、摸，认知经验从可操作的实物进入。",
      },
      {
        title: "寻找藏起来的玩具",
        body: "用纱巾半遮或全遮宝宝喜欢的摇铃，邀请宝宝掀开寻找，在游戏中自然理解“看不见但依然存在”。",
      },
    ],
    question: {
      prompt: "促进10个月婴儿认知探索时，哪种方式更契合课程原则？",
      choices: ["用闪卡快速灌输数字与汉字名称", "用纱巾遮盖玩具做躲猫猫游戏，支持伸手寻找与触摸", "让孩子静坐听20分钟概念讲解"],
      answer: 1,
      explanation: "0—3岁认知经验由可操作的实物与感官经验进入，不以讲解与识记为主。",
    },
    practice: "用一块透气纱巾和宝宝喜欢的玩具玩3次“藏起来找一找”，记录宝宝是否主动掀开纱巾。",
    referenceVideos: referenceVideosFor("cognition"),
    referenceLinks: referenceLinksFor("cognition"),
  },
  {
    id: "cognition-nature-thinking",
    version: "2",
    module: "cognition",
    title: "自然材料对比观察与问题解决",
    summary: "用大小分类、嵌套配对及水沙自然探索培养基础概念、专注力与简单推理。",
    ageBand: "13—36个月",
    minAgeMonths: 13,
    maxAgeMonths: 36,
    tags: ["自然与科学启蒙", "思维与问题解决", "13—36个月"],
    curriculumDimensionOrder: 4,
    multipleIntelligences: ["逻辑—数学", "空间", "自然观察"],
    recommendable: false,
    goals: ["自然探索", "问题解决"],
    purpose: "practice",
    estimatedMinutes: 5,
    cards: [
      {
        title: "生活中的对比与分类",
        body: "在安全看护下比较大石头与小石头、沉与浮、里与外、白天与黑夜，在真实操作中萌芽数感与因果感。",
      },
      {
        title: "保护安静区自主探索",
        body: "孩子专心摆弄嵌套杯或观察盆栽植物时，成人不打断自主活动，仅在需要时提供简短词汇支持。",
      },
    ],
    question: {
      prompt: "孩子在安静区反复试着把不同大小的嵌套杯放进彼此里面时，成人应如何回应？",
      choices: ["立刻拿走玩具告诉他正确顺序", "保持安全陪伴但不打断他的自主试错与探索", "改用算数口算题卡替代"],
      answer: 1,
      explanation: "尊重儿童原则要求不打断婴幼儿自主活动，同时严禁识字、计算等超前训练。",
    },
    practice: "准备3个大小不同的安全容器或两种树叶，陪伴孩子自由对比配对5分钟并记录他的发现。",
    referenceVideos: referenceVideosFor("cognition"),
    referenceLinks: referenceLinksFor("cognition"),
  },
  {
    id: "language-reading-immersion",
    version: "2",
    module: "language",
    title: "早期绘本共读与多元语音浸润边界",
    summary: "围绕绘本共读、儿歌童谣开展母语交流，特色外语浸润不挤占母语时间。",
    ageBand: "13—36个月",
    minAgeMonths: 13,
    maxAgeMonths: 36,
    tags: ["早期阅读", "文学体验", "外语与小语种浸润"],
    curriculumDimensionOrder: 5,
    multipleIntelligences: ["语言"],
    recommendable: false,
    goals: ["早期阅读", "母语倾听"],
    purpose: "demonstrate",
    estimatedMinutes: 5,
    cards: [
      {
        title: "看图共读与重复预测",
        body: "让孩子翻书指图，围绕画面聊一聊“小熊接下来要去哪里”，不要求逐字指读或背诵全文。",
      },
      {
        title: "特色外语浸润的清晰边界",
        body: "若播放简短英文/西班牙语/日语童谣，仅作听力韵律游戏浸润，禁止强制跟读输出、识字背诵，且不得挤占母语互动。",
      },
    ],
    question: {
      prompt: "在语言与多元启蒙维度开展外语韵律游戏时，必须遵守哪项要求？",
      choices: ["每天要求背诵5个英文单词", "只做轻松听力浸润，禁止强制输出并确保母语互动时间不被挤占", "用外语完全替代亲子母语对话"],
      answer: 1,
      explanation: "母语发展是第一任务，外语与小语种仅作特色拓展且不得挤占母语时间、禁止强制输出与识字背诵。",
    },
    practice: "和孩子共读一本熟悉绘本，留出2次停顿让孩子指图或补全熟悉象声词。",
    referenceLinks: referenceLinksFor("language"),
  },
  {
    id: "art-music-aesthetic",
    version: "2",
    module: "art",
    title: "音乐律动与自然声音审美感知",
    summary: "用多元音乐、手摇乐器与身体律动体会节奏和情绪，重过程体验不教专业技巧。",
    ageBand: "0—24个月",
    minAgeMonths: 0,
    maxAgeMonths: 24,
    tags: ["音乐律动", "审美感知", "过程体验"],
    curriculumDimensionOrder: 6,
    multipleIntelligences: ["音乐", "空间"],
    recommendable: false,
    goals: ["音乐律动", "审美感知"],
    purpose: "explain",
    estimatedMinutes: 4,
    cards: [
      {
        title: "自由探索声音与节奏",
        body: "聆听轻柔摇篮曲、民乐或自然风声雨声，用沙锤、木鱼或拍手拍腿做自由节奏回应。",
      },
      {
        title: "不追求成品与技巧评比",
        body: "艺术活动只看孩子当下的愉悦投入与感官体会，不要求拍准固定节拍，也不训练专业表演技巧。",
      },
    ],
    question: {
      prompt: "带1岁半孩子听音乐拍手摇摆时，成人最恰当的态度是？",
      choices: ["纠正动作直到完全合上拍子", "和孩子一起享受声音与身体晃动的过程，不评比对错", "每天规定半小时声乐节拍训练"],
      answer: 1,
      explanation: "艺术审美与表现维度明确限定为过程体验，不追求成品，不训练专业技巧。",
    },
    practice: "选两段风格不同的短音乐（如舒缓弦乐与欢快童谣），陪伴孩子做2分钟自由拍手或摇摆。",
    referenceLinks: referenceLinksFor("art"),
  },
  {
    id: "art-creative-process",
    version: "2",
    module: "art",
    title: "手指画、面团造型与戏剧游戏过程体验",
    summary: "用安全可食级颜料、面团和玩偶剧场自由表达色彩与想象，不以像不像评判作品。",
    ageBand: "13—36个月",
    minAgeMonths: 13,
    maxAgeMonths: 36,
    tags: ["美术创意表达", "戏剧与表演", "过程体验"],
    curriculumDimensionOrder: 6,
    multipleIntelligences: ["音乐", "空间"],
    recommendable: false,
    goals: ["创意表达", "过程体验"],
    purpose: "practice",
    estimatedMinutes: 5,
    cards: [
      {
        title: "安全材料自由涂抹揉捏",
        body: "提供无毒可水洗手指画颜料或面团，鼓励感受色彩混合、线条与空间形状，不套用简笔画模版。",
      },
      {
        title: "玩偶剧场与情景模仿",
        body: "用手偶或生活小道具扮演动物回家、小熊睡觉，鼓励自在模仿声音与动作。",
      },
    ],
    question: {
      prompt: "孩子用手指画颜料涂满整张纸后，家长怎样回应更合适？",
      choices: ["问“你画的这是什么，一点都不像小花”", "描述看到的色彩与动作过程，肯定孩子自由创作的感受", "握着孩子的手替他描出一朵标准简笔画"],
      answer: 1,
      explanation: "艺术活动以过程体验为目的，不追求成品，不进行技巧评比或成人代笔。",
    },
    practice: "用一小块安全面团或两只手偶和孩子玩5分钟自由创作，只记录孩子最喜欢的颜色或动作。",
    referenceLinks: referenceLinksFor("art"),
  },
  {
    id: "life-care-sleep-hygiene",
    version: "2",
    module: "life-care",
    title: "睡前固定仪式与日常盥洗卫生习惯",
    summary: "把睡眠作息与洗手擦脸等照料环节转化为可预期的温暖课程载体。",
    ageBand: "0—24个月",
    minAgeMonths: 0,
    maxAgeMonths: 24,
    tags: ["睡眠作息", "盥洗与卫生习惯", "一日生活渗透"],
    curriculumDimensionOrder: 7,
    multipleIntelligences: ["内省（自理与自我照料）"],
    recommendable: false,
    goals: ["睡眠仪式", "卫生习惯"],
    purpose: "explain",
    estimatedMinutes: 4,
    cards: [
      {
        title: "生活照料本身即课程",
        body: "识别揉眼睛、打哈欠等困意信号，建立“拉窗帘—洗漱—读小故事—轻拍安抚”的固定睡前顺序与睡眠安全检查。",
      },
      {
        title: "温柔引导盥洗步骤",
        body: "餐前便后洗手、用温毛巾擦脸时边做边命名身体部位，不催促、不惩罚偶发意外。",
      },
    ],
    question: {
      prompt: "如何让睡前环节发挥“一日生活渗透”课程作用？",
      choices: ["困了才临时哄睡，每天顺序完全不同", "保持可预期的睡前固定仪式与安全睡眠环境检查，支持自我安抚", "用电子动画片哄睡直到睡着"],
      answer: 1,
      explanation: "固定、安全、温和的睡前仪式能帮助婴幼儿建立稳定作息与安全感。",
    },
    practice: "和家人固定一个三步以内的睡前小仪式，连续实施3天并记录宝宝入睡前的安抚反应。",
    referenceLinks: referenceLinksFor("life-care"),
  },
  {
    id: "life-care-selfhelp-safety",
    version: "2",
    module: "life-care",
    title: "力所能及的生活自理与安全生活启蒙",
    summary: "支持2—3岁幼儿练习穿脱收纳、小劳动与环境危险识别，促进家园协同习惯养成。",
    ageBand: "13—36个月",
    minAgeMonths: 13,
    maxAgeMonths: 36,
    tags: ["生活自理", "安全生活启蒙", "家园共育配套"],
    curriculumDimensionOrder: 7,
    multipleIntelligences: ["内省（自理与自我照料）"],
    recommendable: false,
    goals: ["生活自理", "安全启蒙"],
    purpose: "practice",
    estimatedMinutes: 5,
    cards: [
      {
        title: "分解一步做自理",
        body: "提供低矮鞋架与玩具筐，支持孩子自己脱袜子、把绘本放回筐中或用小抹布擦桌子，享受力所能及的劳动感。",
      },
      {
        title: "生活安全与家园一致",
        body: "在日常情境中认识插座、热水等危险物品，练习简短求救信号，并与托育园保持一致的作息及安全提示语。",
      },
    ],
    question: {
      prompt: "培养2岁半幼儿玩具收纳和生活自理习惯时，哪种方式更有效？",
      choices: ["因为动作慢就一直由大人包办", "用图示分类筐和儿歌一起收一两件，肯定参与过程", "不收完就不准吃晚饭"],
      answer: 1,
      explanation: "把自理融入游戏与日常小步参与，尊重节奏并保持家园协同，更能形成稳定习惯。",
    },
    practice: "今天邀请孩子完成1件小自理（如自己脱掉松口袜子或把两本绘本放回书筐），记录需要成人提示的一步。",
    referenceLinks: referenceLinksFor("life-care"),
  },
];
