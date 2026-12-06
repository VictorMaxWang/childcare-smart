import type { SevenDomainCurriculum } from "./types";

export const SEVEN_DOMAIN_CURRICULUM: SevenDomainCurriculum = {
  title: "0—3岁托育七元课程体系",
  policyBases: {
    sectionTitle: "一、编制依据与体系定位",
    subSectionTitle: "（一）两条主线依据",
    overview:
      "课程的目标、内容与年龄分段依据国家卫生健康委两份文件，课程的组织方式与活动形态依据加德纳多元智能理论。两者分工明确：前者规定“必须做什么”，后者规定“用什么路径去做”。",
    documents: [
      {
        title: "《托育机构保育指导大纲（试行）》",
        issuer: "国家卫生健康委",
        issuedDate: "2021年1月12日",
        documentNumber: "国卫人口发〔2021〕2号",
        citationNumber: 1,
        summary:
          "大纲从营养与喂养、睡眠、生活与卫生习惯、动作、语言、认知、情感与社会性七个方面，分别对7—12个月、13—24个月、25—36个月三个年龄段的婴幼儿提出目标、保育要点和指导建议；并确立“尊重儿童、安全健康、积极回应、科学规范”四项基本原则。本课程七元中的六个维度直接对应这七个方面，睡眠并入生活保育维度。",
        aspects: [
          "营养与喂养",
          "睡眠",
          "生活与卫生习惯",
          "动作",
          "语言",
          "认知",
          "情感与社会性",
        ],
        ageStages: ["7—12个月", "13—24个月", "25—36个月"],
        principles: ["尊重儿童", "安全健康", "积极回应", "科学规范"],
      },
      {
        title: "《婴幼儿早期发展服务指南（试行）》",
        issuer: "国家卫生健康委办公厅",
        issuedDate: "2025年2月8日",
        documentNumber: "国卫办妇幼函〔2024〕467号",
        citationNumber: 2,
        summary:
          "该指南将0—3岁早期发展界定为大运动、精细动作、语言、认知和社会交往能力等方面的发展，明确0—3岁是大脑、神经系统与运动系统发育最快、可塑性最强的窗口期。这一界定为运动、语言、认知、社会性四个维度的课程目标提供了政策口径。",
        aspects: ["大运动", "精细动作", "语言", "认知", "社会交往能力"],
        ageStages: ["0—3岁"],
      },
    ],
    theoreticalBasis: {
      title: "多元智能理论",
      theorist: "加德纳",
      initialYear: 1983,
      initialBook: "《智能的结构》",
      expansionPeriod: "20世纪90年代中期增补自然观察智能",
      intelligences: [
        "语言",
        "逻辑—数学",
        "空间",
        "肢体—动觉",
        "音乐",
        "人际",
        "内省",
        "自然观察",
      ],
      functions: [
        "把“发展”拆成可分别设计活动的通道，避免课程只覆盖语言与认知",
        "为游戏化组织提供依据，即同一目标可经由不同智能通道达成",
      ],
      actionResearchNote:
        "台湾学者施慧如、梁珀华在托婴中心的行动研究也显示，多元智能融入游戏课程后婴幼儿发展更均衡［4］。",
      citationNumbers: [3, 4],
    },
  },
  relationToThreeDomains: {
    sectionTitle: "（二）与原“三元课程”的关系",
    summary:
      "原“三元课程”指营养、心理、体育三个板块。本体系保留其三块内容，但降为子模块，不再作为顶层分类：营养归入营养与食育维度，心理归入情绪心理与社会性维度，体育归入运动与健康维度。另新增认知探索、语言与多元启蒙、艺术审美与表现、生活保育与习惯养成四个维度，用以补齐原体系在认知、语言、艺术以及生活与卫生习惯、睡眠方面的空缺。",
    policyRationale:
      "这一调整有政策依据：大纲的七个方面中，认知、语言、生活与卫生习惯、睡眠四项在原三元分类中没有独立位置，若继续沿用三元框架，这四项只能附着在“心理”或“体育”之下，既不利于分龄落实目标，也不便于保育人员按方面自查。",
    legacyRetainedMappings: [
      {
        legacyName: "营养",
        targetModule: "nutrition",
        targetDimensionTitle: "营养与食育",
      },
      {
        legacyName: "心理",
        targetModule: "psychology",
        targetDimensionTitle: "情绪心理与社会性",
      },
      {
        legacyName: "体育",
        targetModule: "movement",
        targetDimensionTitle: "运动与健康",
      },
    ],
    addedDimensions: [
      { module: "cognition", title: "认知探索" },
      { module: "language", title: "语言与多元启蒙" },
      { module: "art", title: "艺术审美与表现" },
      { module: "life-care", title: "生活保育与习惯养成" },
    ],
  },
  table1: {
    sectionTitle: "（三）七元课程与两项依据的对应",
    title: "表1 七元课程与卫健委大纲七方面、多元智能八种智能的对应",
    note:
      "七个维度与大纲七个方面、多元智能八种智能的对应关系见表1。艺术审美与表现维度在大纲中没有单列的“艺术”方面，其目标散见于认知、情感与社会性的表现性要求，因此该维度主要以音乐智能与空间智能为依据，并在实施中限定为过程体验。",
    rows: [
      {
        order: 1,
        module: "movement",
        dimensionLabel: "1 运动与健康",
        outlineAspect: "动作",
        multipleIntelligences: "肢体—动觉",
      },
      {
        order: 2,
        module: "nutrition",
        dimensionLabel: "2 营养与食育",
        outlineAspect: "营养与喂养",
        multipleIntelligences: "自然观察、肢体—动觉（感官操作通道）",
      },
      {
        order: 3,
        module: "psychology",
        dimensionLabel: "3 情绪心理与社会性",
        outlineAspect: "情感与社会性",
        multipleIntelligences: "人际、内省",
      },
      {
        order: 4,
        module: "cognition",
        dimensionLabel: "4 认知探索",
        outlineAspect: "认知",
        multipleIntelligences: "逻辑—数学、空间、自然观察",
      },
      {
        order: 5,
        module: "language",
        dimensionLabel: "5 语言与多元启蒙",
        outlineAspect: "语言",
        multipleIntelligences: "语言",
      },
      {
        order: 6,
        module: "art",
        dimensionLabel: "6 艺术审美与表现",
        outlineAspect: "大纲未单列，目标见“认知”“情感与社会性”",
        multipleIntelligences: "音乐、空间",
      },
      {
        order: 7,
        module: "life-care",
        dimensionLabel: "7 生活保育与习惯养成",
        outlineAspect: "生活与卫生习惯、睡眠",
        multipleIntelligences: "内省（自理与自我照料）",
      },
    ],
  },
  dimensions: [
    {
      order: 1,
      module: "movement",
      sectionHeading: "二、运动与健康维度",
      title: "运动与健康",
      outlineAspect: "动作",
      subModuleLegacyLabel: "原三元：体育",
      intro:
        "本维度对应大纲“动作”方面，兼顾早期发展指南中的“大运动”与“精细动作”，以肢体—动觉智能为主要通道［1］［2］［3］。动作发展同时与抑制控制、认知灵活性相关：郑权良等对84名4—6岁幼儿的脑成像研究发现，动作技能高分组在抑制控制与认知灵活性任务上的正确率更高、前额叶氧合血红蛋白浓度更大［6］。该研究样本为4—6岁，结论提示动作与认知存在关联，但不能直接推及0—3岁，本维度据此只把“动作带认知”作为活动设计思路，不作为0—3岁的效果承诺。",
      boundaryNote:
        "［6］研究样本为4—6岁幼儿，结论不直接推及0—3岁；仅把“动作带认知”作为活动设计思路，不作为0—3岁的效果承诺。",
      citationNumbers: [1, 2, 3, 5, 6],
      multipleIntelligences: ["肢体—动觉"],
      multipleIntelligencesDisplay: "肢体—动觉",
      subItems: [
        {
          number: 1,
          title: "大运动发展",
          details:
            "0—1岁：俯卧抬头、翻身、爬行、扶坐、扶站，被动抚触操，无约束地板自由活动，头颈与躯干力量练习。1—2岁：独立行走、蹲起、推拉搬运、钻爬、跨越障碍、上下矮台阶，平衡练习。2—3岁：双脚连续跳、单脚短暂站立、跑、躲闪、投掷、攀爬、障碍跑，集体律动游戏。",
        },
        {
          number: 2,
          title: "精细动作发展",
          details:
            "抓握、捏取、物品传递、敲打；叠套玩具、拼搭积木；翻书、撕纸、拧瓶盖；剥取简单食材；涂鸦绘画；串珠、夹子操作；简单工具使用。",
        },
        {
          number: 3,
          title: "感觉统合活动",
          details:
            "前庭觉：摇摆、平衡步道、斜坡爬行、旋转游戏。触觉：玩沙玩水、触觉垫、触觉球、身体抚触。本体觉：钻隧道、软垫负重、肢体力量游戏。",
        },
        {
          number: 4,
          title: "注意力与执行功能启蒙",
          details:
            "听指令做动作、听觉追踪游戏；动静交替切换；运动叙事情景游戏；抑制控制练习；任务式运动。",
        },
        {
          number: 5,
          title: "体能与运动安全",
          details:
            "每日分级户外活动；冷热与身体感受；运动防护；危险动作识别；自我保护；作息与运动平衡。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿动作发展与训练》",
          authors: "代娅丽，胡红梅",
          publisher: "西南大学出版社",
        },
        {
          index: 2,
          title: "《婴幼儿保育活动》",
          authors: "陈艳丽",
          publisher: "高等教育出版社",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "国家高等教育智慧教育平台《托育理论与实务》-6.1婴幼儿动作发展与活动实施",
          url: "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
          category: "mooc",
        },
        {
          index: 2,
          title: "卫健委《婴幼儿早期发展服务指南（试行）》（含亲子玩耍要点）",
          url: "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
          category: "policy",
        },
      ],
      videoLinks: [
        {
          index: 1,
          title: "幼儿在运动中健康成长：陆大江教授揭示幼儿运动中的神奇密码｜科学育儿大讲堂",
          shortUrl: "https://b23.tv/lcOeBAT",
          canonicalUrl: "https://www.bilibili.com/video/BV1oL411x7En/",
          bvid: "BV1oL411x7En",
          author: "上海图书馆",
          durationSeconds: 4190,
          verifiedAt: "2026-12-06T06:06:36.153Z",
          recommendable: false,
          recommendationNote:
            "约70分钟（4190秒）长时公开讲座，超出家长端5/10/20分钟视频预算上限，仅作为参考链接展示，不进入智能推荐候选。",
        },
        {
          index: 2,
          title: "幼儿园大班健康优质公开课《肚子里的火车站》",
          shortUrl: "https://b23.tv/zqnERj7",
          canonicalUrl: "https://www.bilibili.com/video/BV1tr3Q6xE7b/",
          bvid: "BV1tr3Q6xE7b",
          author: "幼教小糖糖",
          durationSeconds: 1072,
          verifiedAt: "2026-12-06T06:06:38.914Z",
          recommendable: false,
          recommendationNote:
            "面向幼儿园大班（5—6岁）集体公开课，非0—3岁家庭照护微课，仅作为参考链接展示，不进入智能推荐候选。",
        },
        {
          index: 3,
          title: "大班健康领域学前教育优质课《我的身体会说话》",
          shortUrl: "https://b23.tv/VhZhru3",
          canonicalUrl: "https://www.bilibili.com/video/BV1Sqq6Y8EKb/",
          bvid: "BV1Sqq6Y8EKb",
          author: "xolovegloria",
          durationSeconds: 1695,
          verifiedAt: "2026-12-06T06:06:42.973Z",
          recommendable: false,
          recommendationNote:
            "面向幼儿园大班且时长超过20分钟（1695秒），仅作为参考链接展示，不进入智能推荐候选。",
        },
      ],
    },
    {
      order: 2,
      module: "nutrition",
      sectionHeading: "三、营养与食育维度",
      title: "营养与食育",
      outlineAspect: "营养与喂养",
      subModuleLegacyLabel: "原三元：营养",
      intro:
        "本维度对应大纲“营养与喂养”方面［1］，内容组织参考张议月、王晶提出的食育课程模型，即食育不止于营养知识，还包含认知、行为、操作、情感与文化五个维度［7］。原三元课程中的“营养”在此由知识普及扩展为可操作、可体验的完整食育。",
      boundaryNote: "药食同源只做体验、不做诊疗。",
      citationNumbers: [1, 7],
      multipleIntelligences: ["自然观察", "肢体—动觉（感官操作通道）"],
      multipleIntelligencesDisplay: "自然观察、肢体—动觉（感官操作通道）",
      subItems: [
        {
          number: 1,
          title: "饮食认知",
          details:
            "认识常见食物的外形、气味、颜色；简单营养常识；食品安全启蒙；食物过敏的自我感知；认识食物来源、农作物与时令食物。",
        },
        {
          number: 2,
          title: "饮食行为养成",
          details:
            "餐前洗手、餐具使用；自主进食；正确进餐坐姿；细嚼慢咽；不挑食偏食；主动饮水；珍惜粮食；餐后简单收拾。",
        },
        {
          number: 3,
          title: "食育操作技能",
          details:
            "择菜、清洗食材；剥蛋壳；揉面团、搅拌；种植与观察植物；简单美食制作体验。",
        },
        {
          number: 4,
          title: "饮食情感体验",
          details:
            "感受食物的色香味；进餐时的积极情绪；感恩食物与劳动者；建立对食物的接纳态度。",
        },
        {
          number: 5,
          title: "饮食文化启蒙",
          details:
            "二十四节气时令食物；传统节日美食；基础餐桌礼仪；家乡饮食习俗；节约粮食。",
        },
        {
          number: 6,
          title: "营养保育照护",
          details:
            "辅食添加认知；饱饿信号识别；饮水习惯；膳食均衡启蒙。药食同源只做体验、不做诊疗。",
          boundaryNote: "药食同源只做体验、不做诊疗。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿膳食与营养》",
          authors: "苏云晶",
          publisher: "西南大学出版社",
        },
        {
          index: 2,
          title: "《婴幼儿营养与科学喂养》",
          authors: "赵妍，甘文玲",
          publisher: "西南大学出版集团",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "卫健委《3岁以下婴幼儿健康养育照护指南（试行）》解读（辅食、喂养照护）",
          url: "https://www.nhc.gov.cn/fys/c100077/202211/6e6de36e041f4308a0b1d887ec9a1eb4.shtml",
          category: "policy",
        },
      ],
      videoLinks: [
        {
          index: 1,
          title: "【食育课堂】探秘美食之中的“文章”，磨砺美食之外的“功夫”：让孩子爱上美食，中福会幼儿园是认真的！",
          shortUrl: "https://b23.tv/ZhnW84N",
          canonicalUrl: "https://www.bilibili.com/video/BV1Jb4y1X78m/",
          bvid: "BV1Jb4y1X78m",
          author: "中国福利会幼儿园",
          durationSeconds: 429,
          verifiedAt: "2026-12-06T06:06:44.798Z",
          recommendable: false,
          recommendationNote:
            "幼儿园（3—6岁）集体食育园所展示案例，不直接作为0—3岁家庭照护推荐候选，仅作参考链接展示。",
        },
      ],
    },
    {
      order: 3,
      module: "psychology",
      sectionHeading: "四、情绪心理与社会性维度",
      title: "情绪心理与社会性",
      outlineAspect: "情感与社会性",
      subModuleLegacyLabel: "原三元：心理",
      intro:
        "本维度对应大纲“情感与社会性”方面［1］，以人际智能与内省智能为主要通道［3］。原三元课程中的“心理”在此保留，但按大纲的表述改为“情绪心理与社会性”，把同伴交往、规则意识等内容纳入同一维度，避免心理支持被处理为单独的情绪安抚活动。",
      citationNumbers: [1, 3],
      multipleIntelligences: ["人际", "内省"],
      multipleIntelligencesDisplay: "人际、内省",
      subItems: [
        {
          number: 1,
          title: "情绪感知与调节",
          details:
            "识别开心、生气、难过、害怕等基础情绪；用语言与动作表达情绪；简单宣泄与安抚方法；情绪签到游戏；接纳负面情绪。",
        },
        {
          number: 2,
          title: "自我意识与安全感",
          details:
            "安全依恋构建；入托分离焦虑的过渡安排；认识自己身体；物品归属“我的、你的”；自我认同与自尊自信。",
        },
        {
          number: 3,
          title: "社会交往能力",
          details:
            "与成人互动；平行游戏与同伴游戏；轮流、等待、分享；简单冲突协商；识别他人情绪；角色扮演社交游戏。",
        },
        {
          number: 4,
          title: "规则与品格启蒙",
          details:
            "集体简单规则；听从温和指令；共情；礼貌用语；初步责任感；爱护同伴与物品。",
        },
        {
          number: 5,
          title: "生活适应与心理支持",
          details:
            "环境熟悉；离别仪式；托育适应支持；挫折耐受；情绪安抚策略。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿身心发展及保育（第二版）》",
          authors: "孙明红",
          publisher: "高等教育出版社",
        },
        {
          index: 2,
          title: "《儿童社会性发展指南：理论到实践》",
          authors: "译著",
          publisher: "人民教育出版社",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "国家高等教育智慧教育平台《托育理论与实务》-6.4婴幼儿情感与社会性发展与活动实施",
          url: "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
          category: "mooc",
        },
        {
          index: 2,
          title: "学堂在线《0-3岁婴幼儿家庭教育与指导》",
          url: "https://higher.smartedu.cn/course/6786f058225d72705e5dd197",
          category: "mooc",
        },
      ],
      videoLinks: [
        {
          index: 3,
          title: "家庭教育指导微课《幼儿情绪管理》",
          shortUrl: "https://b23.tv/0EB6S5z",
          canonicalUrl: "https://www.bilibili.com/video/BV14v4y137ke/",
          bvid: "BV14v4y137ke",
          author: "临界值工作室",
          durationSeconds: 312,
          verifiedAt: "2026-12-06T06:06:46.396Z",
          recommendable: true,
          recommendationNote:
            "5分12秒（312秒）家庭教育指导微课，公开免费且适配0—3岁家长情绪支持场景，已纳入智能推荐候选。",
        },
        {
          index: 4,
          title: "托育师培训课程-1-3岁幼儿情绪发展",
          shortUrl: "https://b23.tv/C4YGwCn",
          canonicalUrl: "https://www.bilibili.com/video/BV1144y187pm/",
          bvid: "BV1144y187pm",
          author: "JL_LI",
          durationSeconds: 1466,
          verifiedAt: "2026-12-06T06:06:47.991Z",
          recommendable: false,
          recommendationNote:
            "面向托育师资的从业培训课程且时长超过20分钟（1466秒），仅作为参考链接展示，不进入智能推荐候选。",
        },
      ],
    },
    {
      order: 4,
      module: "cognition",
      sectionHeading: "五、认知探索维度",
      title: "认知探索",
      outlineAspect: "认知",
      intro:
        "本维度对应大纲“认知”方面与早期发展指南中的“认知”能力［1］［2］，以逻辑—数学、空间、自然观察三种智能为主要通道［3］。活动设计遵循一个原则：认知经验由可操作的实物与感官经验进入，不以讲解与识记为主。",
      boundaryNote: "认知经验由可操作的实物与感官经验进入，不以讲解与识记为主。",
      citationNumbers: [1, 2, 3],
      multipleIntelligences: ["逻辑—数学", "空间", "自然观察"],
      multipleIntelligencesDisplay: "逻辑—数学、空间、自然观察",
      subItems: [
        {
          number: 1,
          title: "五感感官探索",
          details:
            "视觉追视、辨别颜色大小形状；听觉分辨不同声音；嗅觉、味觉、触觉体验；多感官操作材料。",
        },
        {
          number: 2,
          title: "基础概念认知",
          details:
            "物体恒存；多少、大小、长短；上下、里外、远近；数感萌芽；时间初步感知（白天黑夜、饭前饭后）；因果关系。",
        },
        {
          number: 3,
          title: "自然与科学启蒙",
          details:
            "动植物观察；种植角观察；天气感知；水、沙、石头等自然材料探索；生活中简单现象的探究。",
        },
        {
          number: 4,
          title: "思维与问题解决",
          details:
            "拼图、嵌套玩具；寻找藏起来的物品；简单分类与配对；对比观察；想象性游戏。",
        },
        {
          number: 5,
          title: "专注力与记忆力启蒙",
          details:
            "短时任务游戏；记忆小游戏；观察比较；安静区自主探索。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿保育活动》",
          authors: "陈艳丽",
          publisher: "高等教育出版社",
        },
        {
          index: 2,
          title: "《0-3岁婴幼儿的保育与教育》",
          authors: "文颐",
          publisher: "高等教育出版社",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "国家高等教育智慧教育平台《托育理论与实务》-6.2婴幼儿认知发展与活动实施",
          url: "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
          category: "mooc",
        },
        {
          index: 2,
          title: "哈佛Project Zero多元智能原始资料",
          url: "https://pz.harvard.edu/projects/multiple-intelligence-schools",
          category: "academic",
        },
      ],
      videoLinks: [
        {
          index: 3,
          title: "认知发展活动的实施——谢嘉倩",
          shortUrl: "https://b23.tv/HjGcapk",
          canonicalUrl: "https://www.bilibili.com/video/BV1Xr4y157yt/",
          bvid: "BV1Xr4y157yt",
          author: "LYMC520",
          durationSeconds: 498,
          verifiedAt: "2026-12-06T06:06:49.588Z",
          recommendable: false,
          recommendationNote:
            "面向专业师资教学的认知活动实施讲解视频，仅作为参考链接展示，不进入智能推荐候选。",
        },
      ],
    },
    {
      order: 5,
      module: "language",
      sectionHeading: "六、语言与多元启蒙维度",
      title: "语言与多元启蒙",
      outlineAspect: "语言",
      intro:
        "本维度对应大纲“语言”方面与早期发展指南中的“语言”能力［1］［2］，以语言智能为主要通道［3］。母语发展是本维度的第一任务；外语与小语种列为特色拓展，不是大纲要求，实施中不得挤占母语互动时间，也不设识字、背诵与强制输出目标。",
      boundaryNote:
        "母语发展是第一任务；外语与小语种列为特色拓展，不得挤占母语互动时间，不设识字、背诵与强制输出目标。",
      citationNumbers: [1, 2, 3],
      multipleIntelligences: ["语言"],
      multipleIntelligencesDisplay: "语言",
      subItems: [
        {
          number: 1,
          title: "母语倾听与理解",
          details: "听懂日常指令；听懂绘本故事；分辨语音与语调。",
        },
        {
          number: 2,
          title: "母语口语表达",
          details: "发音练习；词汇积累；短句表达；在生活情境中主动开口。",
        },
        {
          number: 3,
          title: "早期阅读",
          details: "绘本共读；看图讲述；重复阅读与预测情节。",
        },
        {
          number: 4,
          title: "文学体验",
          details: "儿歌、童谣、手指谣；简单古诗诵读。",
        },
        {
          number: 5,
          title: "外语与小语种浸润（特色拓展）",
          details:
            "以听力输入与游戏浸润为主，禁止强制输出、识字背诵；英文儿歌与绘本；日常简单指令的语音输入；可选西班牙语、日语等做语音韵律游戏；必须保证母语互动时间不被挤占。",
          boundaryNote: "禁止强制输出、识字背诵，必须保证母语互动时间不被挤占。",
        },
        {
          number: 6,
          title: "非语言沟通",
          details: "手势、表情与肢体表达；简易手势游戏；读懂他人肢体信号。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿语言发展、评估与活动指导》",
          authors: "徐莉、莫立芸",
          publisher: "西南大学出版社",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "国家高等教育智慧教育平台《托育理论与实务》-6.3婴幼儿语言发展与活动实施",
          url: "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
          category: "mooc",
        },
      ],
      videoLinks: [
        {
          index: 2,
          title: "0-2岁语言启蒙各阶段引导关键全收录！",
          shortUrl: "https://b23.tv/v4EDlO9",
          canonicalUrl: "https://www.bilibili.com/video/BV14c411N7RL/",
          bvid: "BV14c411N7RL",
          author: "盆栽麻麻",
          durationSeconds: 494,
          verifiedAt: "2026-12-06T06:06:51.214Z",
          recommendable: true,
          recommendationNote:
            "8分14秒（494秒）0—2岁家庭语言启蒙分阶段引导微课，公开免费且适合家长端预算，已纳入智能推荐候选。",
        },
      ],
    },
    {
      order: 6,
      module: "art",
      sectionHeading: "七、艺术审美与表现维度",
      title: "艺术审美与表现",
      outlineAspect: "大纲未单列，目标见“认知”“情感与社会性”",
      intro:
        "本维度在大纲中没有单列的“艺术”方面，相关目标散见于“认知”“情感与社会性”两类表述，因此本维度主要以音乐智能与空间智能为依据［3］，实施边界也需写明：艺术活动以过程体验为目的，不追求成品，不训练专业技巧。这一限定既符合0—3岁的实际能力，也避免课程被家长期待推向技能训练。",
      boundaryNote: "艺术活动以过程体验为目的，不追求成品，不训练专业技巧。",
      citationNumbers: [3],
      multipleIntelligences: ["音乐", "空间"],
      multipleIntelligencesDisplay: "音乐、空间",
      subItems: [
        {
          number: 1,
          title: "音乐律动",
          details:
            "聆听多种风格的音乐；打击乐器的自由探索；节奏拍打；律动舞蹈；儿歌表演；跟随音乐做肢体动作。",
        },
        {
          number: 2,
          title: "美术创意表达",
          details:
            "手指画、自由涂鸦；黏土与面团造型；拼贴手工；感受色彩与形状；材料的自由创作。",
        },
        {
          number: 3,
          title: "戏剧与表演",
          details: "玩偶剧场；情景角色扮演；简单模仿表演；故事演绎游戏。",
        },
        {
          number: 4,
          title: "审美感知",
          details:
            "感受自然景物；图画与器物的简单欣赏；体会声音、色彩带来的情绪感受。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿艺术启蒙与指导》",
          authors: "陈荣",
          publisher: "西南大学出版社",
          note: "重过程体验，反对技能训练",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "哈佛Project Zero多元智能-音乐、空间智能参考网页",
          url: "https://pz.harvard.edu/projects/multiple-intelligence-schools",
          category: "academic",
        },
      ],
      videoLinks: [],
    },
    {
      order: 7,
      module: "life-care",
      sectionHeading: "八、生活保育与习惯养成维度",
      title: "生活保育与习惯养成",
      outlineAspect: "生活与卫生习惯、睡眠",
      intro:
        "本维度对应大纲“生活与卫生习惯”“睡眠”两个方面，是七个维度中唯一横跨两个方面的维度，也是一日生活渗透原则的主要落点［1］。原三元分类未给生活照料留出独立位置，而0—3岁阶段生活照料本身即课程内容，因此本维度不与“保育”并列，直接作为课程的一域。",
      boundaryNote: "0—3岁阶段生活照料本身即课程内容，以一日生活渗透方式实施。",
      citationNumbers: [1, 2],
      multipleIntelligences: ["内省（自理与自我照料）"],
      multipleIntelligencesDisplay: "内省（自理自我照料）",
      subItems: [
        {
          number: 1,
          title: "盥洗与卫生习惯",
          details: "洗手、擦脸；擦鼻涕；简易刷牙；身体部位认知；身体清洁；如厕训练。",
        },
        {
          number: 2,
          title: "睡眠作息",
          details: "睡前固定仪式；自主入睡；识别困意；稳定作息；睡眠安全；自我安抚。",
        },
        {
          number: 3,
          title: "生活自理",
          details:
            "穿脱鞋袜与外套；玩具收纳；个人物品整理；简单搬运；力所能及的劳动（浇花、擦桌子）。",
        },
        {
          number: 4,
          title: "安全生活启蒙",
          details: "环境危险识别；不触碰危险物品；陌生人概念；简单求救信号；伤害规避。",
        },
        {
          number: 5,
          title: "家园共育配套",
          details: "家长课堂；家庭延伸小任务；科学育儿观念引导；家园习惯协同培养。",
        },
      ],
      books: [
        {
          index: 1,
          title: "《婴幼儿生活保育（第二版）》",
          authors: "周昶、尹毅",
          publisher: "高等教育出版社",
          note: "配套数字资源",
        },
        {
          index: 2,
          title: "《婴幼儿保育活动》",
          authors: "陈艳丽",
          publisher: "高等教育出版社",
        },
      ],
      externalLinks: [
        {
          index: 1,
          title: "国家高等教育智慧教育平台《托育理论与实务》-4.1托育生活课程",
          url: "https://higher.smartedu.cn/h5/course/6a2b271886debac74e23a990",
          category: "mooc",
        },
        {
          index: 2,
          title: "《婴幼儿早期发展服务指南（试行）》政府公开网页（含自评表、养育小组主题）",
          url: "https://www.gov.cn/zhengce/zhengceku/202502/content_7002859.htm",
          category: "policy",
        },
      ],
      videoLinks: [],
    },
  ],
  implementationRules: {
    sectionTitle: "九、实施要求",
    intro: "七元课程在一线执行时需遵守四条硬约束，前三条直接来自大纲。",
    principles: [
      {
        name: "尊重儿童",
        operationalization: "不打断婴幼儿的自主活动",
      },
      {
        name: "安全健康",
        operationalization: "环境与材料先做安全排查",
      },
      {
        name: "积极回应",
        operationalization: "对哭声、手势等信号及时回应",
      },
      {
        name: "科学规范",
        operationalization: "活动设计有依据、可记录",
      },
    ],
    ageStageRule: {
      stages: ["7—12个月", "13—24个月", "25—36个月"],
      summary:
        "三个年龄段分段落实。课程目标按7—12个月、13—24个月、25—36个月三段设置，与大纲分段一致［1］。",
      mixedAgeRule: "混龄班按“同一活动、分层目标”处理，不按年龄整班切分。",
    },
    playAndDailyLifeRule:
      "游戏化与一日生活渗透。所有内容通过游戏与生活环节实施，不设集体教学式的知识讲授；进餐、盥洗、入睡、户外活动均为课程载体。",
    teacherRatioAndGrowthRecord: {
      standardBasis: "《托育机构设置标准（试行）》",
      ratios: [
        { classType: "乳儿班", ratio: "1:3" },
        { classType: "托小班", ratio: "1:5" },
        { classType: "托大班", ratio: "1:7" },
      ],
      growthRecordRule:
        "每名婴幼儿建立成长记录，记录以观察事实为主，用于调整下一周活动。",
    },
    prohibitions: [
      "不进行识字、计算等超前训练",
      "外语浸润不挤占母语互动时间",
      "艺术活动不追求成品与技巧评比",
    ],
  },
  referencesSection: {
    sectionTitle: "十、参考链接与发布时间",
    intro:
      "下列链接为正文［1］—［7］的对应出处，均可点击访问。发布日期为文件或文献的正式印发（发表）时间，访问日期统一为2026年11月11日。",
    unifiedAccessDate: "2026年11月11日",
    references: [
      {
        number: 1,
        label: "国家卫生健康委：《托育机构保育指导大纲（试行）》解读",
        citationText:
          "国家卫生健康委：《托育机构保育指导大纲（试行）》解读，国卫人口发〔2021〕2号，文件印发日期2021年1月12日，解读页2021年1月13日发布。",
        publishedDate: "2021年1月12日（解读页2021年1月13日发布）",
        url: "https://www.nhc.gov.cn/rkjcyjtfzs/c100147/202101/28ad10c0d35c49d288a5a1567ca1d74e.shtml",
      },
      {
        number: 2,
        label: "国家卫生健康委办公厅：《婴幼儿早期发展服务指南（试行）》",
        citationText:
          "国家卫生健康委办公厅：《婴幼儿早期发展服务指南（试行）》，国卫办妇幼函〔2024〕467号，2025年2月8日发布。",
        publishedDate: "2025年2月8日",
        url: "https://www.nhc.gov.cn/fys/c100078/202502/19c9c6dee0274d23822f313a99ae1779.shtml",
      },
      {
        number: 3,
        label: "Harvard Project Zero：Multiple Intelligence Schools",
        citationText:
          "Harvard Project Zero：Multiple Intelligence Schools，加德纳于1983年出版《智能的结构》提出七种智能，20世纪90年代中期增补自然观察智能；页面更新日期2025年7月18日。",
        publishedDate: "2025年7月18日",
        url: "https://pz.harvard.edu/projects/multiple-intelligence-schools",
      },
      {
        number: 4,
        label: "施慧如、梁珀华：《多元智能理论与游戏融入托婴中心课程之行动研究》",
        citationText:
          "施慧如、梁珀华：《多元智能理论与游戏融入托婴中心课程之行动研究》，《兒童照顧與教育》第六期，2016年9月；全文PDF发布于弘光科技大学幼儿保育系网站（此处为该系网站入口）。",
        publishedDate: "2016年9月",
        url: "https://cce.hk.edu.tw/",
      },
      {
        number: 5,
        label: "闫坤、张浩然、周诗雨、厉育纲：《婴幼儿早期运动的神经机制及对托幼机构开展体育活动的启示》",
        citationText:
          "闫坤、张浩然、周诗雨、厉育纲：《婴幼儿早期运动的神经机制及对托幼机构开展体育活动的启示》，《心理学进展》2025年第8期，第1—9页，2025年8月。",
        publishedDate: "2025年8月",
        url: "https://pdf.hanspub.org/ap_1135773.pdf",
      },
      {
        number: 6,
        label: "郑权良、李红娟、宁科等：《幼儿动作发展水平与抑制控制和认知灵活性加工的差异》",
        citationText:
          "郑权良、李红娟、宁科等：《幼儿动作发展水平与抑制控制和认知灵活性加工的差异》，《中国学校卫生》2024年第2期，2024年2月。研究对象为4—6岁幼儿，结论不直接适用于0—3岁。",
        publishedDate: "2024年2月",
        note: "研究对象为4—6岁幼儿，结论不直接适用于0—3岁。",
        url: "http://www.cjsh.org.cn/cn/article/doi/10.16835/j.cnki.1000-9817.2024060",
      },
      {
        number: 7,
        label: "张议月、王晶：《幼儿园食育课程的理论透视、实践导向与模型构想》",
        citationText:
          "张议月、王晶：《幼儿园食育课程的理论透视、实践导向与模型构想》，《早期教育（幼教·教育教学）》2023年第9期，第10—12页，2023年9月。",
        publishedDate: "2023年9月",
        url: "https://qikan.cqvip.com/Qikan/Article/Detail?id=7110513256",
      },
    ],
  },
};
