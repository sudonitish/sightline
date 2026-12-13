import * as cheerio from "cheerio";

/* ================================================================== */
/*  robots.txt — RFC 9309 group matching                               */
/* ================================================================== */

export interface RobotsGroup {
  agents: string[];
  rules: { allow: boolean; path: string }[];
}

export function parseRobotsTxt(text: string): { groups: RobotsGroup[]; sitemaps: string[] } {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const idx = line.indexOf(":");
    if (idx < 1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (key === "allow" || key === "disallow") {
      if (current) current.rules.push({ allow: key === "allow", path: value });
      lastWasAgent = false;
    } else if (key === "sitemap") {
      if (value) sitemaps.push(value);
    } else {
      lastWasAgent = false;
    }
  }
  return { groups, sitemaps };
}

function ruleRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

export interface RobotsDecision {
  allowed: boolean;
  /** true when no group named this agent and the `*` group decided */
  viaWildcard: boolean;
  /** true when robots.txt has no group that applies at all */
  noGroup: boolean;
}

/** Whether `agent` may fetch `path` (path + query). Longest matching rule wins; Allow wins ties. */
export function robotsDecision(groups: RobotsGroup[], agent: string, path = "/"): RobotsDecision {
  const token = agent.toLowerCase();
  let matched = groups.filter((g) => g.agents.includes(token));
  let viaWildcard = false;
  if (!matched.length) {
    matched = groups.filter((g) => g.agents.includes("*"));
    viaWildcard = true;
  }
  if (!matched.length) return { allowed: true, viaWildcard: true, noGroup: true };
  let best: { allow: boolean; len: number } | null = null;
  for (const g of matched) {
    for (const r of g.rules) {
      if (!r.path) continue; // an empty Disallow allows everything
      if (!ruleRegex(r.path).test(path)) continue;
      const len = r.path.replace(/\$$/, "").length;
      if (!best || len > best.len || (len === best.len && r.allow && !best.allow)) best = { allow: r.allow, len };
    }
  }
  return { allowed: best ? best.allow : true, viaWildcard, noGroup: false };
}

/* ================================================================== */
/*  AI crawlers                                                        */
/* ================================================================== */

export type BotKind = "search" | "user" | "training";

export interface AiBotSpec {
  id: string;
  org: string;
  kind: BotKind;
  note: string;
  /** robots.txt-only token: not a real crawler, so no User-Agent probe */
  tokenOnly?: boolean;
}

export const AI_BOTS: AiBotSpec[] = [
  { id: "OAI-SearchBot", org: "OpenAI", kind: "search", note: "Finds pages to cite in ChatGPT search answers" },
  { id: "ChatGPT-User", org: "OpenAI", kind: "user", note: "Opens your page when a ChatGPT user asks about it" },
  { id: "Claude-SearchBot", org: "Anthropic", kind: "search", note: "Indexes pages for Claude's search answers" },
  { id: "Claude-User", org: "Anthropic", kind: "user", note: "Opens your page when a Claude user asks about it" },
  { id: "PerplexityBot", org: "Perplexity", kind: "search", note: "Builds Perplexity's search index" },
  { id: "Perplexity-User", org: "Perplexity", kind: "user", note: "Opens your page when a Perplexity user asks about it" },
  { id: "GPTBot", org: "OpenAI", kind: "training", note: "Collects content to train OpenAI models" },
  { id: "ClaudeBot", org: "Anthropic", kind: "training", note: "Collects content to train Claude models" },
  { id: "Google-Extended", org: "Google", kind: "training", note: "Controls Gemini training and grounding. Does not affect Google Search", tokenOnly: true },
  { id: "Applebot-Extended", org: "Apple", kind: "training", note: "Controls Apple AI training. Does not affect Siri or Spotlight search", tokenOnly: true },
  { id: "CCBot", org: "Common Crawl", kind: "training", note: "Open web archive that many AI labs train on" },
  { id: "Meta-ExternalAgent", org: "Meta", kind: "training", note: "Collects content to train Meta AI models" },
  { id: "Bytespider", org: "ByteDance", kind: "training", note: "Collects content for ByteDance AI models" },
  { id: "Amazonbot", org: "Amazon", kind: "search", note: "Powers Alexa and Amazon AI answers" },
];

export type RobotsVerdict = "allowed" | "blocked" | "unknown";

export interface AiBotResult extends AiBotSpec {
  robots: RobotsVerdict;
  viaWildcard: boolean;
}

export function assessBots(robotsText: string | null, path = "/"): AiBotResult[] {
  const groups = robotsText != null ? parseRobotsTxt(robotsText).groups : null;
  return AI_BOTS.map((b) => {
    if (!groups) return { ...b, robots: "unknown", viaWildcard: false };
    const d = robotsDecision(groups, b.id, path);
    return { ...b, robots: d.allowed ? "allowed" : "blocked", viaWildcard: d.viaWildcard };
  });
}

/* ================================================================== */
/*  llms.txt                                                           */
/* ================================================================== */

export interface LlmsResult {
  checked: boolean;
  found: boolean;
  valid: boolean;
  url: string | null;
  status: number | null;
  bytes: number;
  hasTitle: boolean;
  links: number;
}

export function assessLlms(url: string | null, status: number | null, text: string | null, contentType: string | null): LlmsResult {
  if (status == null) return { checked: false, found: false, valid: false, url, status, bytes: 0, hasTitle: false, links: 0 };
  const body = (text || "").trim();
  const isText = !contentType || /text\/(plain|markdown)|octet-stream/i.test(contentType);
  const found = status >= 200 && status < 300 && body.length > 0 && isText && !/^\s*<(!doctype|html)/i.test(body);
  const hasTitle = /^#\s+\S/m.test(body);
  const links = (body.match(/\[[^\]]+\]\(https?:\/\/[^)\s]+\)/g) || []).length;
  return { checked: true, found, valid: found && hasTitle && links > 0, url, status, bytes: body.length, hasTitle, links };
}

/* ================================================================== */
/*  Server-level bot probe                                             */
/* ================================================================== */

export interface ProbeResult {
  bot: string;
  status: number | null;
  verdict: "ok" | "blocked" | "inconclusive";
  note?: string;
}

export interface ProbeSummary {
  checked: boolean;
  baseline: number | null;
  results: ProbeResult[];
}

export const PROBE_AGENTS: { bot: string; ua: string }[] = [
  { bot: "GPTBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot" },
  { bot: "ClaudeBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)" },
  { bot: "PerplexityBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)" },
];

export const BASELINE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const BLOCK_STATUSES = new Set([401, 403, 406, 429, 451, 503]);

export function judgeProbe(bot: string, status: number | null, baseline: number | null, note?: string): ProbeResult {
  if (status == null) return { bot, status, verdict: "inconclusive", note: note || "No response" };
  const baselineOk = baseline != null && baseline < 400;
  if (!baselineOk) return { bot, status, verdict: "inconclusive", note: "The plain fetch was blocked too, so this cannot be compared" };
  if (BLOCK_STATUSES.has(status)) return { bot, status, verdict: "blocked", note };
  return { bot, status, verdict: status < 400 ? "ok" : "inconclusive", note };
}

/* ================================================================== */
/*  Page content, entity and opt-out signals                           */
/* ================================================================== */

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

const ORG_TYPE = /(Organization|Business|Corporation|Store|Restaurant|Bakery|Person|Brand|Hotel|School|University|NGO|Clinic|Service)$/;
const ARTICLE_TYPE = /(Article|BlogPosting|NewsArticle|Report|TechArticle|ScholarlyArticle)$/;

function collectNodes(input: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(input)) input.forEach((x) => collectNodes(x, out));
  else if (input && typeof input === "object") {
    out.push(input as Record<string, unknown>);
    for (const v of Object.values(input as Record<string, unknown>)) if (v && typeof v === "object") collectNodes(v, out);
  }
  return out;
}

const typesOf = (n: Record<string, unknown>): string[] => {
  const t = n["@type"];
  return (Array.isArray(t) ? t : t ? [t] : []).map((x) => String(x).replace(/^.*[/#]/, ""));
};

export interface AiContent {
  wordCount: number;
  rawTextLength: number;
  renderedTextLength: number;
  jsDependent: boolean;
  h2Count: number;
  questionHeadings: number;
  lists: number;
  tables: number;
  paragraphs: number;
  avgParagraphWords: number;
  longParagraphs: number;
  hasMain: boolean;
  hasArticle: boolean;
  h1Count: number;
}

export interface AiEntity {
  schemaTypes: string[];
  hasOrganization: boolean;
  isArticle: boolean;
  sameAs: number;
  hasAuthor: boolean;
  hasPublished: boolean;
  hasModified: boolean;
  about: boolean;
  contact: boolean;
  privacy: boolean;
  terms: boolean;
}

export interface AiOptOut {
  tags: string[];
  noai: boolean;
  noimageai: boolean;
  nosnippet: boolean;
  maxSnippetZero: boolean;
  dataNosnippet: number;
}

export function analyzeAiPage(
  html: string,
  opts: { rawSource?: string; rendered?: { rawTextLength: number; renderedTextLength: number; jsDependent: boolean }; xRobotsTag?: string | null; lastModified?: string | null }
): { content: AiContent; entity: AiEntity; optOut: AiOptOut } {
  const $ = cheerio.load(html);

  /* ----- content structure ----- */
  const paras = $("main p, article p, body p")
    .toArray()
    .map((el) => words($(el).text().replace(/\s+/g, " ")))
    .filter((n) => n >= 5);
  const uniqueParas = paras.length;
  const avg = uniqueParas ? Math.round(paras.reduce((a, b) => a + b, 0) / uniqueParas) : 0;
  const headingTexts = $("h2, h3")
    .toArray()
    .map((el) => $(el).text().replace(/\s+/g, " ").trim());
  const questionHeadings = headingTexts.filter((t) => /\?$/.test(t) || /^(who|what|why|how|when|where|which|can|does|do|is|are|should|will)\b/i.test(t)).length;
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const rendered = opts.rendered || { rawTextLength: bodyText.length, renderedTextLength: bodyText.length, jsDependent: false };
  const content: AiContent = {
    wordCount: words(bodyText),
    rawTextLength: rendered.rawTextLength,
    renderedTextLength: rendered.renderedTextLength,
    jsDependent: rendered.jsDependent,
    h2Count: $("h2").length,
    questionHeadings,
    lists: $("ul, ol").filter((_, el) => $(el).children("li").length >= 2).length,
    tables: $("table").length,
    paragraphs: uniqueParas,
    avgParagraphWords: avg,
    longParagraphs: paras.filter((n) => n > 120).length,
    hasMain: $("main").length > 0,
    hasArticle: $("article").length > 0,
    h1Count: $("h1").length,
  };

  /* ----- entity / trust ----- */
  const nodes: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      collectNodes(JSON.parse($(el).html() || "{}"), nodes);
    } catch {
      /* invalid JSON-LD is reported by the structured-data check */
    }
  });
  const typed = nodes.filter((n) => n["@type"]);
  const schemaTypes = [...new Set(typed.flatMap(typesOf))];
  const sameAsRaw = nodes.flatMap((n) => (n.sameAs ? (Array.isArray(n.sameAs) ? n.sameAs : [n.sameAs]) : []));
  const metaName = (n: string) => $(`meta[name="${n}"], meta[property="${n}"]`).attr("content");
  const linkMatches = (re: RegExp) =>
    $("a[href]")
      .toArray()
      .some((el) => re.test(($(el).attr("href") || "").split("?")[0]) || re.test($(el).text().trim()));
  const entity: AiEntity = {
    schemaTypes,
    hasOrganization: schemaTypes.some((t) => ORG_TYPE.test(t)),
    isArticle: schemaTypes.some((t) => ARTICLE_TYPE.test(t)) || metaName("og:type") === "article",
    sameAs: new Set(sameAsRaw.map(String)).size,
    hasAuthor: nodes.some((n) => n.author) || !!metaName("author") || $('a[rel~="author"]').length > 0,
    hasPublished: nodes.some((n) => n.datePublished) || !!metaName("article:published_time") || $("time[datetime]").length > 0,
    hasModified: nodes.some((n) => n.dateModified) || !!metaName("article:modified_time") || !!opts.lastModified,
    about: linkMatches(/\babout\b/i),
    contact: linkMatches(/\bcontact\b/i),
    privacy: linkMatches(/\bprivacy\b/i),
    terms: linkMatches(/\b(terms|tos)\b/i),
  };

  /* ----- opt-outs ----- */
  const aiNames = new Set(AI_BOTS.map((b) => b.id.toLowerCase()).concat(["anthropic-ai", "googlebot", "robots"]));
  const tags: string[] = [];
  let directives = (opts.xRobotsTag || "").toLowerCase();
  $("meta[name]").each((_, el) => {
    const name = ($(el).attr("name") || "").toLowerCase();
    if (!aiNames.has(name)) return;
    const c = ($(el).attr("content") || "").toLowerCase();
    directives += `, ${c}`;
    if (name !== "robots" && name !== "googlebot") tags.push(`${name}: ${c}`);
  });
  const noai = /\bnoai\b/.test(directives);
  const noimageai = /\bnoimageai\b/.test(directives);
  if (noai) tags.push("noai");
  if (noimageai) tags.push("noimageai");
  const optOut: AiOptOut = {
    tags: [...new Set(tags)],
    noai,
    noimageai,
    nosnippet: /\bnosnippet\b/.test(directives),
    maxSnippetZero: /max-snippet:\s*0\b/.test(directives),
    dataNosnippet: $("[data-nosnippet]").length,
  };

  return { content, entity, optOut };
}

/* ================================================================== */
/*  Combined payload                                                   */
/* ================================================================== */

export interface AiReadiness {
  robotsChecked: boolean;
  bots: AiBotResult[];
  llms: LlmsResult;
  probe: ProbeSummary;
  content: AiContent;
  entity: AiEntity;
  optOut: AiOptOut;
}

export function buildAiReadiness(parts: {
  page: ReturnType<typeof analyzeAiPage>;
  robotsText: string | null;
  path?: string;
  llms: LlmsResult;
  probe: ProbeSummary;
}): AiReadiness {
  return {
    robotsChecked: parts.robotsText != null,
    bots: assessBots(parts.robotsText, parts.path || "/"),
    llms: parts.llms,
    probe: parts.probe,
    ...parts.page,
  };
}
