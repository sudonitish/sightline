import type { Audit, DeviceResult, ReportData } from "@/types/report";
import type { IconName } from "@/lib/icons";

/* ------------------------------------------------------------------ */
/*  The five questions the report is organised around                 */
/* ------------------------------------------------------------------ */

export type QuestionKey = "find" | "click" | "ai" | "fast" | "trust";

export const QUESTIONS: { key: QuestionKey; label: string; short: string; icon: IconName; blurb: string }[] = [
  { key: "find", label: "Can Google find it?", short: "Crawl & index", icon: "ScanEye", blurb: "Indexability, canonical, robots, redirects, headings, rendering and HTML validity." },
  { key: "click", label: "Will people click?", short: "Snippet & share", icon: "Search", blurb: "Title and description fit, Google result preview, social cards and rich-result markup." },
  { key: "ai", label: "Can AI read it?", short: "AI readiness", icon: "Bot", blurb: "Whether ChatGPT, Claude and Perplexity can reach, parse and quote the page: crawler access, llms.txt, no-JS content, structure and entity signals." },
  { key: "fast", label: "Is it fast?", short: "Speed", icon: "Zap", blurb: "Real-user Core Web Vitals next to Lighthouse lab metrics, page weight and loading filmstrip." },
  { key: "trust", label: "Can everyone use it safely?", short: "Trust & access", icon: "Shield", blurb: "Security headers, HTTPS and cookies, accessibility audits and best practices." },
];

export type TabId = "overview" | QuestionKey;
export const TABS: TabId[] = ["overview", "find", "click", "ai", "fast", "trust"];
export const isTab = (s: string | undefined): s is TabId => !!s && (TABS as string[]).includes(s);

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

export const hostOf = (u: string) => {
  try {
    return new URL(u).hostname;
  } catch {
    return (u || "").replace(/^https?:\/\//, "").split("/")[0];
  }
};

export const scoreToGrade = (s: number) => (s >= 90 ? "A" : s >= 80 ? "B" : s >= 70 ? "C" : s >= 50 ? "D" : "F");

export const fmtBytes = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`);

const weighted = (checks: [boolean, number][]) => {
  const total = checks.reduce((s, [, w]) => s + w, 0) || 1;
  return Math.round((checks.reduce((s, [ok, w]) => s + (ok ? w : 0), 0) / total) * 100);
};

const avg = (xs: (number | null | undefined)[]) => {
  const n = xs.filter((x): x is number => typeof x === "number");
  return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null;
};

export function deviceResult(data: ReportData, device: "mobile" | "desktop"): DeviceResult | null {
  const p = data.psiResults;
  if (!p || p.failed) return null;
  return p[device] || p[device === "mobile" ? "desktop" : "mobile"] || null;
}

/* ------------------------------------------------------------------ */
/*  Sub-scores                                                         */
/* ------------------------------------------------------------------ */

export function securityScore(data: ReportData) {
  if (!data.security?.available) return null;
  const core = ["Content-Security-Policy", "Strict-Transport-Security", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"];
  const present = core.filter((k) => data.security.headers[k]?.present).length;
  const httpsOk = data.security.https ? 1 : 0;
  const noMixed = data.security.mixedContent.length === 0 ? 1 : 0;
  return Math.round(((present / core.length) * 0.6 + httpsOk * 0.25 + noMixed * 0.15) * 100);
}

export function structuredScore(data: ReportData) {
  const blocks = data.schema?.jsonLdScripts?.flatMap((s) => s.validation || []) || [];
  const known = blocks.filter((b) => b.known);
  if (known.length) return Math.round((known.filter((b) => b.richResultEligible).length / known.length) * 100);
  if (blocks.length) return 70;
  if (data.schema?.hasMicrodata || data.schema?.hasRdfa) return 50;
  return 0;
}

export function findScore(data: ReportData, v: DeviceResult | null) {
  const s = data.seo;
  const structural = weighted([
    [!!data.indexability?.indexable, 3],
    [data.robotsTxt?.allowed !== false, 2],
    [data.meta?.type === "html" || (data.meta?.statusCode > 0 && data.meta.statusCode < 400), 3],
    [!!s?.canonical?.href, 1],
    [!s?.canonical?.href || s.canonical.isSelf, 1],
    [!!s?.lang, 1],
    [!!s?.viewport, 1],
    [!!s?.doctype, 0.5],
    [!s?.headings?.missingH1 && !s?.headings?.multipleH1, 1],
    [(data.redirectChain?.length || 0) <= 2, 1],
    [!data.rendered?.jsDependent, 1],
    ...(data.robotsTxt?.sitemapCheck ? ([[data.robotsTxt.sitemapCheck.ok, 1]] as [boolean, number][]) : []),
  ]);
  return v?.seo.score != null ? Math.round(structural * 0.5 + v.seo.score * 0.5) : structural;
}

export function clickScore(data: ReportData) {
  const t = data.seo?.title?.charCount || 0;
  const d = data.seo?.description?.charCount || 0;
  const so = data.social || ({} as ReportData["social"]);
  const base = weighted([
    [t >= 10 && t <= 60, 2],
    [d >= 50 && d <= 160, 2],
    [!!so.ogTitle, 1],
    [!!so.ogDescription, 1],
    [!!so.ogImage, 2],
    [!!so.twitterCard, 0.5],
  ]);
  return Math.round(base * 0.8 + structuredScore(data) * 0.2);
}

/** Weighted 0–100 score for "Can AI read it?". Null while the check is pending or missing (old scans). */
export function aiScore(data: ReportData): number | null {
  const ai = data.aiReadiness;
  if (!ai || ai.pending || !ai.content) return null;
  const parts: [number, number][] = []; // [fraction 0..1, weight]
  const access = ai.bots.filter((b) => (b.kind === "search" || b.kind === "user") && b.robots !== "unknown");
  if (access.length) parts.push([access.filter((b) => b.robots === "allowed").length / access.length, 5]);
  const judged = ai.probe?.results?.filter((r) => r.verdict !== "inconclusive") || [];
  if (ai.probe?.checked && judged.length) parts.push([judged.every((r) => r.verdict === "ok") ? 1 : 0, 3]);
  const c = ai.content;
  parts.push([c.jsDependent ? 0 : c.rawTextLength >= 200 ? 1 : 0.4, 4]);
  parts.push([aiStructureFraction(ai), 3]);
  parts.push([ai.entity.hasOrganization ? 1 : 0, 2]);
  parts.push([ai.entity.sameAs > 0 ? 1 : 0, 1.5]);
  if (ai.entity.isArticle) {
    parts.push([ai.entity.hasAuthor ? 1 : 0, 1]);
    parts.push([(ai.entity.hasPublished ? 0.5 : 0) + (ai.entity.hasModified ? 0.5 : 0), 1]);
  }
  parts.push([(ai.entity.about ? 0.4 : 0) + (ai.entity.contact ? 0.4 : 0) + (ai.entity.privacy ? 0.2 : 0), 1.5]);
  if (ai.llms?.checked) parts.push([ai.llms.valid ? 1 : ai.llms.found ? 0.5 : 0, 1]);
  parts.push([ai.optOut.nosnippet || ai.optOut.maxSnippetZero ? 0 : 1, 2]);
  const total = parts.reduce((a, [, w]) => a + w, 0);
  return Math.round((parts.reduce((a, [f, w]) => a + f * w, 0) / total) * 100);
}

/** 0..1: how easy the page is to lift answers out of (sections, lists, short paragraphs). */
export function aiStructureFraction(ai: NonNullable<ReportData["aiReadiness"]>): number {
  const c = ai.content;
  const shortParas = c.paragraphs > 0 && c.avgParagraphWords <= 80 && c.longParagraphs / c.paragraphs <= 0.2;
  return (
    (c.h2Count >= 2 ? 0.35 : c.h2Count === 1 ? 0.15 : 0) +
    (c.lists + c.tables >= 1 ? 0.2 : 0) +
    (shortParas ? 0.25 : c.paragraphs > 0 ? 0.1 : 0) +
    (c.hasMain || c.hasArticle ? 0.1 : 0) +
    (c.h1Count === 1 ? 0.1 : 0)
  );
}

export function questionScores(data: ReportData, v: DeviceResult | null): Record<QuestionKey, number | null> {
  return {
    find: findScore(data, v),
    click: clickScore(data),
    ai: aiScore(data),
    fast: v?.performance.score ?? null,
    trust: avg([v?.accessibility.score, v?.bestPractices.score, securityScore(data)]),
  };
}

export const overallScore = (q: Record<QuestionKey, number | null>) => avg(Object.values(q)) ?? 0;

export function verdictFor(q: Record<QuestionKey, number | null>) {
  const PHRASE: Record<QuestionKey, string> = {
    find: "has crawl or index problems",
    click: "has a weak search snippet",
    ai: "is hard for AI assistants to reach or read",
    fast: "loads slowly",
    trust: "has security or accessibility gaps",
  };
  const weak = (Object.keys(q) as QuestionKey[]).filter((k) => q[k] !== null && (q[k] as number) < 70);
  const strong = (Object.keys(q) as QuestionKey[]).filter((k) => q[k] !== null && (q[k] as number) >= 90);
  if (!weak.length && strong.length >= 3) return "Strong everywhere. Google can crawl it, the snippet sells it, and it holds up for real users.";
  if (!weak.length) return "A solid page. Nothing is broken, but each area has room to improve.";
  const list = weak.map((k) => PHRASE[k]);
  const joined = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  return strong.length ? `Good foundation, but it ${joined}.` : `This page ${joined}.`;
}

/* ------------------------------------------------------------------ */
/*  Fixes — problem → why → exact fix → spec                           */
/* ------------------------------------------------------------------ */

export type Impact = "high" | "medium" | "low";

export interface Fix {
  id: string;
  title: string;
  why: string;
  impact: Impact;
  section: QuestionKey;
  code?: string;
  codeLang?: "html" | "http" | "json";
  learn?: string;
  value?: string;
  /** Sort key within an impact level. */
  weight: number;
  source: "rule" | "lighthouse";
}

const IMPACT_RANK: Record<Impact, number> = { high: 3, medium: 2, low: 1 };
const LH_SECTION: Record<string, QuestionKey> = { performance: "fast", seo: "find", accessibility: "trust", bestPractices: "trust" };
// Lighthouse audits already covered (with code) by our own rules.
const LH_DUPES = new Set(["document-title", "meta-description", "image-alt", "html-has-lang", "viewport", "is-crawlable", "canonical", "is-on-https"]);

const esc = (s: string) => s.replace(/"/g, "&quot;");

export function deriveFixes(data: ReportData, v: DeviceResult | null): Fix[] {
  const out: Fix[] = [];
  const add = (f: Omit<Fix, "source" | "weight"> & { weight?: number }) => out.push({ weight: 1, ...f, source: "rule" });
  const s = data.seo;
  const url = data.meta?.finalUrl || data.meta?.targetUrl || "https://example.com/";
  const live = data.meta?.type === "url";

  /* --- Can Google find it? --- */
  if (live && data.meta.statusCode >= 400)
    add({ id: "http-status", section: "find", impact: "high", weight: 10, title: `Page returns HTTP ${data.meta.statusCode}`, why: "Google drops pages that return errors from the index. Fix the route or redirect it to a live page.", learn: "https://developers.google.com/search/docs/crawling-indexing/http-network-errors" });
  if (!data.indexability?.indexable)
    add({ id: "noindex", section: "find", impact: "high", weight: 10, title: "Page is blocked from the index (noindex)", why: "A noindex directive tells Google to never show this page in results. Remove it unless the page is meant to be private.", code: `<meta name="robots" content="index, follow">`, codeLang: "html", learn: "https://developers.google.com/search/docs/crawling-indexing/block-indexing" });
  if (data.robotsTxt?.allowed === false)
    add({ id: "robots-txt-block", section: "find", impact: "high", weight: 9, title: "robots.txt disallows this URL", why: "Googlebot will not crawl a disallowed path, so content and link changes are never seen.", code: `# robots.txt\nUser-agent: *\nAllow: ${(() => { try { return new URL(url).pathname; } catch { return "/"; } })()}`, codeLang: "http", learn: "https://developers.google.com/search/docs/crawling-indexing/robots/intro" });
  if (!s?.viewport)
    add({ id: "viewport", section: "find", impact: "high", weight: 6, title: "No mobile viewport", why: "Google indexes the mobile version first. Without a viewport the page renders as a zoomed-out desktop layout.", code: `<meta name="viewport" content="width=device-width, initial-scale=1">`, codeLang: "html", learn: "https://developer.chrome.com/docs/lighthouse/pwa/viewport" });
  if (live && !s?.canonical?.href)
    add({ id: "canonical", section: "find", impact: "medium", weight: 4, title: "Missing canonical link", why: "Without a canonical, URL variants (tracking params, trailing slashes) can split ranking signals.", code: `<link rel="canonical" href="${esc(url)}">`, codeLang: "html", learn: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls" });
  if (s?.headings?.missingH1)
    add({ id: "h1-missing", section: "find", impact: "medium", weight: 3, title: "No H1 heading", why: "The H1 is the strongest on-page signal of what the page is about. Add exactly one.", code: `<h1>${esc(s?.title?.text?.split(/[|–—-]/)[0]?.trim() || "What this page is about")}</h1>`, codeLang: "html" });
  else if (s?.headings?.multipleH1)
    add({ id: "h1-multiple", section: "find", impact: "low", weight: 1, title: "Multiple H1 headings", why: "Several H1s blur the page topic. Keep one H1 and demote the rest to H2." });
  if (data.rendered?.jsDependent)
    add({ id: "js-dependent", section: "find", impact: "medium", weight: 3, title: "Main content needs JavaScript to appear", why: "Most of the visible text is missing from the raw HTML. Google can render JS, but it is delayed and fragile. Server-render the main content." });
  if ((data.redirectChain?.length || 0) > 2)
    add({ id: "redirect-chain", section: "find", impact: "low", weight: 2, title: `${data.redirectChain.length - 1} redirects before the page loads`, why: "Each hop adds latency and leaks link equity. Point links straight at the final URL.", value: `${data.redirectChain.length - 1} hops` });
  if (!s?.lang)
    add({ id: "lang", section: "find", impact: "low", weight: 1, title: "No language declared", why: "The lang attribute helps Google serve the page to the right audience and lets screen readers pick the right voice.", code: `<html lang="en">`, codeLang: "html" });

  const sm = data.robotsTxt?.sitemapCheck;
  if (live && sm && !sm.ok)
    add({ id: "sitemap-missing", section: "find", impact: "medium", weight: 3, title: sm.listedInRobots ? "Sitemap listed in robots.txt cannot be read" : "No XML sitemap found", why: sm.listedInRobots ? `${sm.url} returned ${sm.status ?? "no response"} or is not valid sitemap XML, so crawlers cannot use it to discover pages.` : "A sitemap lists every URL you want crawled and helps new or deep pages get discovered faster.", code: `# robots.txt\nSitemap: ${new URL("/sitemap.xml", url.startsWith("http") ? url : "https://example.com").href}`, codeLang: "http", learn: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview" });
  else if (live && sm?.ok && !sm.listedInRobots)
    add({ id: "sitemap-unlisted", section: "find", impact: "low", weight: 1, title: "Sitemap is not listed in robots.txt", why: "Crawlers (including AI crawlers) look for a Sitemap line in robots.txt first. It costs one line.", code: `# robots.txt\nSitemap: ${sm.url}`, codeLang: "http" });

  /* --- Will people click? --- */
  const t = s?.title;
  if (!t?.charCount)
    add({ id: "title-missing", section: "click", impact: "high", weight: 8, title: "Missing title tag", why: "The title is the blue link in Google. Without it, Google invents one from page text.", code: `<title>Primary keyword – ${esc(data.meta?.host || "Brand")}</title>`, codeLang: "html", learn: "https://developers.google.com/search/docs/appearance/title-link" });
  else if (t.charCount > 60)
    add({ id: "title-long", section: "click", impact: "medium", weight: 3, title: "Title gets cut off in search results", why: `At ${t.charCount} characters (~${t.pixelWidth}px) Google truncates it with an ellipsis. Keep it under 60 characters with the key phrase first.`, code: `<title>${esc(t.text.slice(0, 57).trim())}…</title>`, codeLang: "html", value: `${t.charCount} chars` });
  const d = s?.description;
  if (!d?.charCount)
    add({ id: "description-missing", section: "click", impact: "medium", weight: 4, title: "Missing meta description", why: "Without one, Google pulls a random sentence for the snippet. A written description raises click-through.", code: `<meta name="description" content="One or two sentences that sell the click, 50–160 characters.">`, codeLang: "html", learn: "https://developers.google.com/search/docs/appearance/snippet" });
  else if (d.charCount < 50 || d.charCount > 160)
    add({ id: "description-length", section: "click", impact: "low", weight: 2, title: d.charCount < 50 ? "Meta description is too short" : "Meta description gets truncated", why: "Aim for 50–160 characters so the snippet fills two lines without being cut.", value: `${d.charCount} chars` });
  if (!data.social?.ogImage)
    add({ id: "og-image", section: "click", impact: "medium", weight: 3, title: "No share image (og:image)", why: "Links shared on Slack, LinkedIn, WhatsApp or X show as a bare text card. A 1200×630 image gets far more clicks.", code: `<meta property="og:image" content="${esc(new URL("/og.png", url.startsWith("http") ? url : "https://example.com").href)}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">`, codeLang: "html", learn: "https://ogp.me/" });
  if (!data.social?.twitterCard)
    add({ id: "twitter-card", section: "click", impact: "low", weight: 1, title: "No Twitter/X card type", why: "Without twitter:card, X shows a small summary card even when you have a large image.", code: `<meta name="twitter:card" content="summary_large_image">`, codeLang: "html" });
  const blocks = data.schema?.jsonLdScripts?.flatMap((x) => x.validation || []) || [];
  if (!blocks.length && !data.schema?.hasMicrodata)
    add({ id: "schema-missing", section: "click", impact: "low", weight: 2, title: "No structured data", why: "schema.org markup makes the page eligible for rich results (stars, FAQs, breadcrumbs, sitelinks search).", code: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: data.meta?.host || "Your site", url }, null, 2), codeLang: "json", learn: "https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data" });
  blocks.filter((b) => b.richResultEligible === false).forEach((b, i) =>
    add({ id: `schema-required-${i}`, section: "click", impact: "medium", weight: 3, title: `${b.type} markup is missing required fields`, why: `Google ignores this block for rich results until it has: ${b.requiredMissing.join(", ")}.`, value: b.requiredMissing.join(", ") })
  );

  /* --- Can AI read it? --- */
  const ai = data.aiReadiness;
  if (ai && !ai.pending && ai.content) {
    const origin = (() => { try { return new URL(url).origin; } catch { return "https://example.com"; } })();
    const blockedAccess = ai.bots.filter((b) => (b.kind === "search" || b.kind === "user") && b.robots === "blocked");
    if (blockedAccess.length)
      add({ id: "ai-bots-blocked", section: "ai", impact: "high", weight: 9, title: `robots.txt blocks ${blockedAccess.length} AI search or assistant bot${blockedAccess.length > 1 ? "s" : ""}`, why: "These crawlers fetch pages so ChatGPT, Claude and Perplexity can cite you in answers. Blocked, your page cannot appear there. Blocking training bots (GPTBot, ClaudeBot) is a separate choice and is not penalised.", code: `# robots.txt: let AI search and assistant bots read the site\n${blockedAccess.map((b) => `User-agent: ${b.id}\nAllow: /`).join("\n\n")}`, codeLang: "http", value: blockedAccess.map((b) => b.id).join(", "), learn: "https://platform.openai.com/docs/bots" });
    const serverBlocked = (ai.probe?.results || []).filter((r) => r.verdict === "blocked");
    if (serverBlocked.length)
      add({ id: "ai-server-block", section: "ai", impact: "high", weight: 8, title: `Your server turns away ${serverBlocked.map((r) => r.bot).join(", ")}`, why: "Requested with their crawler names, the page answers with an error while a normal browser gets it. A CDN or firewall bot rule is the usual cause. robots.txt cannot fix that: allow the verified AI crawlers in your bot-protection settings.", value: serverBlocked.map((r) => `${r.bot} ${r.status}`).join(", ") });
    if (ai.optOut.nosnippet || ai.optOut.maxSnippetZero)
      add({ id: "ai-snippet-block", section: "ai", impact: "medium", weight: 4, title: "A snippet limit stops search and AI from quoting you", why: "nosnippet or max-snippet:0 removes your text from Google results and AI Overviews. Remove it unless you truly want no excerpts.", code: `<meta name="robots" content="max-snippet:-1, max-image-preview:large">`, codeLang: "html", learn: "https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag" });
    if (!ai.entity.hasOrganization)
      add({ id: "ai-org-schema", section: "ai", impact: "medium", weight: 5, title: "No Organization or Person markup", why: "AI systems decide who a page is from by reading entity data. Organization markup with sameAs links to your official profiles makes you unambiguous.", code: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: data.meta?.host || "Your organization", url: origin, logo: `${origin}/logo.png`, sameAs: ["https://www.linkedin.com/company/your-company", "https://x.com/your-handle"] }, null, 2), codeLang: "json", learn: "https://schema.org/Organization" });
    else if (ai.entity.sameAs === 0)
      add({ id: "ai-sameas", section: "ai", impact: "low", weight: 3, title: "Organization markup has no sameAs links", why: "sameAs ties your site to the same entity on LinkedIn, Wikipedia and other profiles, which helps AI systems recognise it.", code: `"sameAs": [\n  "https://www.linkedin.com/company/your-company",\n  "https://x.com/your-handle"\n]`, codeLang: "json" });
    if (ai.entity.isArticle && (!ai.entity.hasAuthor || !ai.entity.hasPublished || !ai.entity.hasModified))
      add({ id: "ai-article-meta", section: "ai", impact: "medium", weight: 3, title: "Article has no clear author or dates", why: "Author, published and updated dates are how AI answers judge who wrote something and how fresh it is.", code: JSON.stringify({ "@type": "Article", author: { "@type": "Person", name: "Author name" }, datePublished: "2025-01-15", dateModified: "2025-06-01" }, null, 2), codeLang: "json" });
    if (ai.content.wordCount >= 150 && aiStructureFraction(ai) < 0.6)
      add({ id: "ai-structure", section: "ai", impact: "low", weight: 2, title: "Content is hard to quote in pieces", why: "AI answers lift short passages. Use H2 sections (questions work well), keep paragraphs under about 80 words, and use lists or tables for facts.", value: `${ai.content.h2Count} H2, ${ai.content.avgParagraphWords} words per paragraph` });
    if (!ai.entity.about && !ai.entity.contact)
      add({ id: "ai-trust-pages", section: "ai", impact: "low", weight: 2, title: "No About or Contact page linked", why: "Clear ownership and contact details are basic trust signals for both search engines and AI answers.", code: `<a href="/about">About</a>\n<a href="/contact">Contact</a>`, codeLang: "html" });
    if (ai.llms?.checked && !ai.llms.valid)
      add({ id: "ai-llms", section: "ai", impact: "low", weight: 1, title: ai.llms.found ? "llms.txt is missing a title or links" : "No llms.txt file", why: "llms.txt is a plain-text guide to your best pages for AI tools. Support is still emerging and no major AI search has confirmed using it, so treat it as cheap and optional.", code: `# ${data.meta?.host || "Your site"}\n> One sentence on what this site offers.\n\n## Key pages\n- [Pricing](${origin}/pricing): plans and costs\n- [Docs](${origin}/docs): how it works`, codeLang: "http", learn: "https://llmstxt.org/" });
  }

  /* --- Is it fast? --- */
  if ((data.images?.missingDims || 0) > 0)
    add({ id: "img-dims", section: "fast", impact: "low", weight: 2, title: `${data.images.missingDims} images without width/height`, why: "Images with no dimensions push content around as they load. That layout shift hurts CLS.", code: `<img src="hero.jpg" width="1200" height="630" alt="…">`, codeLang: "html" });

  /* --- Can everyone use it safely? --- */
  if (live && !data.security?.https)
    add({ id: "https", section: "trust", impact: "high", weight: 9, title: "Served over plain HTTP", why: "Browsers mark HTTP pages as Not secure, and HTTPS is a Google ranking signal. Redirect all traffic to HTTPS." });
  if ((data.security?.mixedContent?.length || 0) > 0)
    add({ id: "mixed-content", section: "trust", impact: "medium", weight: 4, title: `${data.security.mixedContent.length} insecure (http://) resources`, why: "Mixed content gets blocked or flagged by browsers on HTTPS pages.", code: data.security.mixedContent.slice(0, 3).map((u) => u.replace(/^http:/, "https:")).join("\n") });
  if ((data.images?.missingAlt || 0) > 0) {
    const ex = data.images.missingAltExtracts?.[0];
    add({ id: "img-alt", section: "trust", impact: "medium", weight: 3, title: `${data.images.missingAlt} images missing alt text`, why: "Screen-reader users hear nothing for these images, and Google Images can't tell what they show.", code: ex ? ex.replace(/<img/i, '<img alt="Describe what the image shows"') : `<img src="…" alt="Describe what the image shows">`, codeLang: "html" });
  }
  if (data.security?.available) {
    const h = data.security.headers;
    if (data.security.https && !h["Strict-Transport-Security"]?.present)
      add({ id: "hsts", section: "trust", impact: "medium", weight: 3, title: "No HSTS header", why: "Without HSTS, the first visit can be downgraded to HTTP by an attacker on the network.", code: "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload", codeLang: "http", learn: "https://developer.mozilla.org/docs/Web/HTTP/Headers/Strict-Transport-Security" });
    if (!h["Content-Security-Policy"]?.present)
      add({ id: "csp", section: "trust", impact: "low", weight: 2, title: "No Content-Security-Policy", why: "A CSP is the main defence against injected scripts (XSS). Start in report-only mode and tighten.", code: "Content-Security-Policy-Report-Only: default-src 'self'; img-src 'self' data: https:; script-src 'self'", codeLang: "http", learn: "https://developer.mozilla.org/docs/Web/HTTP/CSP" });
    if (!h["X-Content-Type-Options"]?.present)
      add({ id: "nosniff", section: "trust", impact: "low", weight: 1, title: "No X-Content-Type-Options header", why: "Stops browsers guessing file types, which closes a class of content-injection attacks. One line to add.", code: "X-Content-Type-Options: nosniff", codeLang: "http" });
  }

  /* --- Lighthouse --- */
  if (v) {
    for (const [cat, section] of Object.entries(LH_SECTION)) {
      const audits: Audit[] = (v as unknown as Record<string, { audits: Audit[] }>)[cat]?.audits || [];
      for (const a of audits) {
        if (a.score === null || a.score >= 0.9 || LH_DUPES.has(a.id)) continue;
        if (a.scoreDisplayMode && a.scoreDisplayMode !== "binary" && a.scoreDisplayMode !== "numeric" && a.scoreDisplayMode !== "metricSavings") continue;
        const w = a.weight || 0;
        const impact: Impact = a.score < 0.5 && w >= 5 ? "high" : a.score < 0.5 || w >= 3 ? "medium" : "low";
        const desc = (a.description || "").replace(/\[Learn .*?\]\((.*?)\).*/, "").replace(/\[(.*?)\]\((.*?)\)/g, "$1").trim();
        const learn = (a.description || "").match(/\[Learn .*?\]\((.*?)\)/)?.[1];
        out.push({ id: a.id, title: a.title, why: desc, impact, section, learn, value: a.displayValue, weight: (w || 1) * (1 - a.score), source: "lighthouse" });
      }
    }
  }

  // De-dupe by id, rank by impact then weight.
  const seen = new Set<string>();
  return out
    .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
    .sort((a, b) => IMPACT_RANK[b.impact] - IMPACT_RANK[a.impact] || b.weight - a.weight);
}

export const impactColor = (i: Impact) => (i === "high" ? "var(--c-rose)" : i === "medium" ? "var(--c-amber)" : "var(--mute)");

/* ------------------------------------------------------------------ */
/*  Snapshot used for history + re-scan diff                           */
/* ------------------------------------------------------------------ */

/**
 * Overall scores of two scans, averaged over the questions both have. Scans saved before a
 * question existed (e.g. "Can AI read it?") would otherwise show a fake drop or gain.
 */
export function sharedOverall(
  a: Partial<Record<QuestionKey, number | null>>,
  b: Partial<Record<QuestionKey, number | null>> | undefined
): { a: number; b: number } | null {
  const keys = (Object.keys(a) as QuestionKey[]).filter((k) => typeof a[k] === "number" && typeof b?.[k] === "number");
  if (!keys.length) return null;
  const mean = (r: Partial<Record<QuestionKey, number | null>>) => Math.round(keys.reduce((s, k) => s + (r[k] as number), 0) / keys.length);
  return { a: mean(a), b: mean(b as Partial<Record<QuestionKey, number | null>>) };
}

export interface ScoreSnapshot {
  overall: number;
  q: Partial<Record<QuestionKey, number | null>>;
  fixIds: string[];
}

export function snapshot(data: ReportData): ScoreSnapshot {
  const v = deviceResult(data, "mobile");
  const q = questionScores(data, v);
  return { overall: overallScore(q), q, fixIds: deriveFixes(data, v).map((f) => f.id) };
}

/** Shorten a raw engine error (Lighthouse etc.) to a readable first sentence. */
export function tidyError(msg: string | undefined | null, fallback: string): string {
  if (!msg) return fallback;
  const first = msg
    .replace(/^Lighthouse returned error:\s*/i, "")
    .split(/(?<=[.!?])\s/)[0]
    .replace(/\s*\(Details:.*$/, "");
  return first.length > 160 ? first.slice(0, 157) + "…" : first;
}
