export const COURSE_MODULE_KEYS = [
  "movement",
  "nutrition",
  "psychology",
  "cognition",
  "language",
  "art",
  "life-care",
] as const;

export type CourseModule = (typeof COURSE_MODULE_KEYS)[number];

export const COURSE_MODULE_LABELS: Record<CourseModule, string> = {
  movement: "运动与健康",
  nutrition: "营养与食育",
  psychology: "情绪心理与社会性",
  cognition: "认知探索",
  language: "语言与多元启蒙",
  art: "艺术审美与表现",
  "life-care": "生活保育与习惯养成",
};

export type CourseFeedback = "helpful" | "not-helpful" | "too-long" | "tried";

export interface CourseVideoRef {
  url: string;
  title: string;
  author: string;
  durationSeconds: number | null;
  discoveredAt: string;
  verifiedAt: string | null;
  verificationStatus: "verified" | "pending" | "unavailable";
  evidence: string;
}

export interface CurriculumPolicyDocument {
  title: string;
  issuer: string;
  issuedDate: string;
  documentNumber: string;
  citationNumber: number;
  summary: string;
  aspects?: string[];
  ageStages?: string[];
  principles?: string[];
}

export interface CurriculumTable1Row {
  order: number;
  module: CourseModule;
  dimensionLabel: string;
  outlineAspect: string;
  multipleIntelligences: string;
}

export interface CurriculumBookRef {
  index: number;
  title: string;
  authors: string;
  publisher: string;
  note?: string;
}

export interface CurriculumExternalLink {
  index?: number;
  title: string;
  url: string;
  category: "mooc" | "policy" | "academic" | "reference";
  note?: string;
}

export interface CurriculumVideoLink {
  index?: number;
  title: string;
  shortUrl: string;
  canonicalUrl: string;
  bvid: string;
  author: string;
  durationSeconds: number;
  verifiedAt: string;
  recommendable: boolean;
  recommendationNote: string;
}

export interface CurriculumDimensionSpec {
  order: number;
  module: CourseModule;
  sectionHeading: string;
  title: string;
  outlineAspect: string;
  subModuleLegacyLabel?: string;
  intro: string;
  boundaryNote?: string;
  citationNumbers: number[];
  multipleIntelligences: string[];
  multipleIntelligencesDisplay: string;
  subItems: {
    number: number;
    title: string;
    details: string;
    boundaryNote?: string;
  }[];
  books: CurriculumBookRef[];
  externalLinks: CurriculumExternalLink[];
  videoLinks: CurriculumVideoLink[];
}

export interface CurriculumImplementationRules {
  sectionTitle: string;
  intro: string;
  principles: {
    name: string;
    operationalization: string;
  }[];
  ageStageRule: {
    stages: string[];
    summary: string;
    mixedAgeRule: string;
  };
  playAndDailyLifeRule: string;
  teacherRatioAndGrowthRecord: {
    standardBasis: string;
    ratios: {
      classType: string;
      ratio: string;
    }[];
    growthRecordRule: string;
  };
  prohibitions: string[];
}

export interface CurriculumCitationRef {
  number: number;
  label: string;
  citationText: string;
  publishedDate: string;
  note?: string;
  url: string;
}

export interface SevenDomainCurriculum {
  title: string;
  policyBases: {
    sectionTitle: string;
    subSectionTitle: string;
    overview: string;
    documents: CurriculumPolicyDocument[];
    theoreticalBasis: {
      title: string;
      theorist: string;
      initialYear: number;
      initialBook: string;
      expansionPeriod: string;
      intelligences: string[];
      functions: string[];
      actionResearchNote: string;
      citationNumbers: number[];
    };
  };
  relationToThreeDomains: {
    sectionTitle: string;
    summary: string;
    policyRationale: string;
    legacyRetainedMappings: {
      legacyName: string;
      targetModule: CourseModule;
      targetDimensionTitle: string;
    }[];
    addedDimensions: {
      module: CourseModule;
      title: string;
    }[];
  };
  table1: {
    sectionTitle: string;
    title: string;
    note: string;
    rows: CurriculumTable1Row[];
  };
  dimensions: CurriculumDimensionSpec[];
  implementationRules: CurriculumImplementationRules;
  referencesSection: {
    sectionTitle: string;
    intro: string;
    unifiedAccessDate: string;
    references: CurriculumCitationRef[];
  };
}

export interface CareCourse {
  id: string;
  version: string;
  module: CourseModule;
  title: string;
  summary: string;
  ageBand: string;
  minAgeMonths: number;
  maxAgeMonths: number;
  tags: string[];
  curriculumDimensionOrder: number;
  multipleIntelligences: string[];
  subModuleLegacyLabel?: string;
  recommendable: boolean;
  goals: string[];
  purpose: "explain" | "demonstrate" | "practice";
  cards: { title: string; body: string }[];
  question: { prompt: string; choices: string[]; answer: number; explanation: string };
  practice: string;
  estimatedMinutes: number;
  video?: CourseVideoRef;
  referenceVideos?: CurriculumVideoLink[];
  referenceLinks?: CurriculumExternalLink[];
}

export interface CourseLearningEvent {
  requestId: string;
  courseId: string;
  courseVersion: string;
  type: "opened" | "answer" | "practice" | "feedback";
  answer?: number;
  completed?: boolean;
  feedback?: CourseFeedback;
  note?: string;
  recommendationJobId?: string;
  createdAt?: string;
}

export interface CourseRecommendation {
  courseIds: string[];
  reason: string;
  goals: string[];
  score: {
    total: number;
    coverage: number;
    relevance: number;
    complementarity: number;
    preference: number;
    redundancy: number;
    durationSeconds: number;
  };
  algorithmVersion: string;
  model: string;
  embeddingModel: string;
  embeddingDimension: number;
  reused: boolean;
}

export interface CourseRecommendationJob {
  jobId: string;
  requestId: string;
  childId: string;
  status: "pending" | "running" | "completed" | "failed" | "unknown";
  result: CourseRecommendation | null;
  error: string | null;
  createdAt: string;
  expiresAt: string;
}
