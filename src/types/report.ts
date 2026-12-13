import type { AiReadiness } from "@/lib/aiReadiness";
export type { AiReadiness } from "@/lib/aiReadiness";

/* Shape of the /api/analyze payload (assembled from streamed patches). */

export interface Audit {
  id: string;
  title: string;
  description?: string;
  score: number | null;
  scoreDisplayMode?: string;
  displayValue?: string;
  weight?: number;
  details?: any;
}

export interface CategoryResult {
  score: number | null;
  audits: Audit[];
}

export interface XRayFinding {
  id: string;
  title: string;
  category: string;
  score: number;
  displayValue: string;
  snippet: string;
  rect: { left: number; top: number; width: number; height: number };
}

export interface CruxMetric {
  percentile?: number;
  category?: "FAST" | "AVERAGE" | "SLOW";
  distributions?: { min: number; max?: number; proportion: number }[];
}

export interface DeviceResult {
  performance: CategoryResult;
  accessibility: CategoryResult;
  bestPractices: CategoryResult;
  seo: CategoryResult;
  vitals: Record<string, any>;
  filmstrip: { data: string; timing: number }[];
  crux: Record<string, CruxMetric> | null;
  cruxOverall: "FAST" | "AVERAGE" | "SLOW" | null;
  screenshot: string | null;
  xray: { shot: string; width: number; height: number; findings: XRayFinding[] } | null;
}

export interface PsiResults {
  failed: boolean;
  /** Client-side only: Lighthouse still running in a live scan. */
  pending?: boolean;
  errorMsg?: string;
  mobile: DeviceResult | null;
  desktop: DeviceResult | null;
}

export interface HeaderCheck {
  value: string | null;
  present: boolean;
  risk: string;
  info: boolean;
}

export interface ReportData {
  meta: {
    type: "url" | "html";
    targetUrl: string;
    finalUrl: string;
    statusCode: number;
    httpVersion: string | null;
    responseTimeMs: number | null;
    ttfbMs: number | null;
    pageWeightBytes: number;
    host: string | null;
    /** Early viewport screenshot from the headless browser (live scan). */
    preview?: string | null;
  };
  redirectChain: { url: string; status: number | null }[];
  indexability: { indexable: boolean; reason: string };
  robotsTxt?: {
    fetched: boolean;
    /** Whether Googlebot may crawl this URL (RFC 9309 group + longest-match rules). */
    allowed: boolean | null;
    sitemaps: string[];
    pending?: boolean;
    sitemapCheck?: { url: string; status: number | null; ok: boolean; isIndex: boolean; urlCount: number; listedInRobots: boolean } | null;
  };
  /** "Can AI read it?" — crawler access, llms.txt, no-JS visibility, structure, entity signals. */
  aiReadiness?: AiReadiness & { pending?: boolean };
  seo: {
    title: { text: string; charCount: number; pixelWidth: number };
    description: { text: string; charCount: number; pixelWidth: number };
    canonical: { href: string | null; resolved: string | null; isSelf: boolean; isAbsolute: boolean; count: number };
    robots: { raw: string | null; xRobotsTag: string | null; index: boolean; follow: boolean; [k: string]: unknown };
    lang: string | null;
    charset: string | null;
    viewport: string | null;
    doctype: boolean;
    favicon: string | null;
    themeColor: string | null;
    manifest: string | null;
    headings: {
      tree: { level: number; text: string }[];
      counts: { level: number; count: number }[];
      missingH1: boolean;
      multipleH1: boolean;
      skipped: { from: number; to: number }[];
      emptyHeadings: number;
    };
    content: {
      wordCount: number;
      htmlLength: number;
      textLength: number;
      densityRatio: number;
      fleschReadingEase: number | null;
      avgWordsPerSentence: number;
      thinContent: boolean;
    };
    hreflang: { entries: { lang: string; href: string }[]; hasXDefault: boolean; hasSelfReference: boolean; invalidCodes: string[] };
  };
  links: {
    total: number; internal: number; external: number; nofollow: number; empty: number; nonDescriptive: number; hasBaseUrl: boolean;
    items: { href: string; resolved: string | null; anchorText: string; rel: string; target: string; type: string; nonDescriptive: boolean }[];
  };
  images: {
    total: number; missingAlt: number; missingDims: number; missingAltExtracts: string[];
    items: { src: string; alt: string | null; hasAlt: boolean; isDecorative: boolean; width: string | null; height: string | null; missingDims: boolean; loading: string | null }[];
  };
  fullMeta: Record<string, string>;
  social: {
    ogTitle: string; ogDescription: string; ogImage: string; ogType: string; ogSiteName: string;
    twitterCard: string; twitterTitle: string; twitterDescription: string; twitterImage: string; twitterSite: string;
  };
  schema: {
    jsonLdScripts: { raw: string; parsed: any[]; validation: SchemaValidation[] }[];
    jsonLdObjects: any[];
    hasMicrodata: boolean;
    hasRdfa: boolean;
    microdataCount: number;
  };
  landmarks: Record<"hasMain" | "hasNav" | "hasFooter" | "hasHeader" | "hasArticle" | "hasAside", boolean>;
  security: {
    https: boolean;
    mixedContent: string[];
    insecureForms: boolean;
    protocolRelativeLinks: number;
    headers: Record<string, HeaderCheck>;
    cookies: { name: string; secure: boolean; httpOnly: boolean; sameSite: string | null }[];
    available: boolean;
  };
  rendered: { rawTextLength: number; renderedTextLength: number; jsDependent: boolean };
  psiResults: PsiResults;
  w3cData?: any;
  title?: string;
  description?: string;
}

export interface SchemaValidation {
  type: string;
  requiredMissing: string[];
  recommendedMissing: string[];
  richResultEligible: boolean | null;
  known: boolean;
}

/* ---------- Streaming protocol (NDJSON, one event per line) ---------- */

export type StageId = "browser" | "onpage" | "robots" | "ai" | "w3c" | "lighthouse:mobile" | "lighthouse:desktop";
export type StageStatus = "pending" | "running" | "done" | "error" | "skipped";

export type ScanEvent =
  | { t: "stage"; id: StageId; status: StageStatus; ms?: number; note?: string }
  | { t: "patch"; data: Partial<ReportData> }
  | { t: "error"; message: string }
  | { t: "done" };

export type Device = "mobile" | "desktop";
