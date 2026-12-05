export type Grade = "A" | "B" | "C" | "D" | "E";

export type PathGroup = "市区核心" | "近中环折中" | "偏远大房子";

export type LocationStatus = "verified" | "unverified";

export type Tier = {
  label: string;
  text: string;
};

export type SourceLink = {
  title: string;
  site: string;
  href: string;
};

export type Community = {
  id: string;
  name: string;
  grade: Grade;
  /** 透明评级依据：必须对照公开标准，说明为何是该档；未清洗前可为空 */
  gradeReason?: string;
  positioning: string;
  area: string;
  district: string;
  plate: string;
  address: string;
  year: string;
  unitTypes: string;
  budget: string;
  tiers: Tier[];
  listings: string;
  transactions: string;
  transit: string;
  commute: string;
  school: string;
  parkingFee: string;
  amenities: string;
  environment: string;
  propertyMgmt: string;
  living: string;
  retention: string;
  pros: string[];
  cons: string[];
  summary: string;
  links: SourceLink[];
  sourceGroup: string;
  sourceSub: string | null;
  path: PathGroup;
  lng: number | null;
  lat: number | null;
  locationStatus: LocationStatus;
  locationNote: string;
  locationSource: string | null;
  locationPageName: string | null;
};

export type Plate = {
  id: string;
  district: string;
  name: string;
  lng: number;
  lat: number;
  count: number;
};

export const GRADE_ORDER: Grade[] = ["A", "B", "C", "D", "E"];

export const PATHS: PathGroup[] = ["市区核心", "近中环折中", "偏远大房子"];

/**
 * 透明评级标准（已建档盘内相对比较，非全市排名）。
 * 判定看四件事：①策略圈匹配 ②预算内户型是否说得清 ③年份/坐标能否核 ④硬伤是否叠加。
 */
export const GRADE_STYLE: Record<
  Grade,
  { ink: string; bg: string; ring: string; hint: string; standard: string; checks: string }
> = {
  A: {
    ink: "#145c40",
    bg: "#e5f3ec",
    ring: "#1f8a5b",
    hint: "四项都过关，无明显硬伤",
    standard: "策略圈清楚；预算内能说清买什么；年份/坐标可核；无明显硬伤叠加。",
    checks: "圈层✓ 户型✓ 可核✓ 硬伤少",
  },
  B: {
    ink: "#1a4478",
    bg: "#e7f0f8",
    ring: "#2d6cb3",
    hint: "大体可用，一项须认的取舍",
    standard: "大盘面可用，但有一项要主动接受（贴上沿、混建、通勤、费用等）。",
    checks: "三项尚可 + 一项取舍",
  },
  C: {
    ink: "#7a5424",
    bg: "#f6efe3",
    ring: "#b08a45",
    hint: "口径内，日常代价更明显",
    standard: "仍在口径内，但圈层偏弱 / 总价或面积贴边 / 样本薄 / 须核项多。",
    checks: "能买，但代价可见",
  },
  D: {
    ink: "#7a3e32",
    bg: "#f8ebe6",
    ring: "#c46a55",
    hint: "多项短板叠加",
    standard: "区位、户型、核验、费用等多项短板同时存在，不当优先池。",
    checks: "短板 ≥2 且互相加重",
  },
  E: {
    ink: "#5c3348",
    bg: "#f4eaf0",
    ring: "#8d5a72",
    hint: "已入单里相对最弱",
    standard: "口径边缘或硬伤突出，仅作边界样本，默认不优先看。",
    checks: "边缘样本",
  },
};

export const GRADE_LEGEND_INTRO =
  "评级标准公开：在本图鉴已建档小区之间相对比较。每条档案必须写「评级依据」。缺数据标「无」，不编造。";
