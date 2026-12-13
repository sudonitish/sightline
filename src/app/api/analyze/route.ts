import * as cheerio from 'cheerio';
import puppeteer from 'puppeteer';
import type { ScanEvent, StageId } from '@/types/report';
import { assertPublicUrl, safeFetch, BlockedUrlError } from '@/lib/ssrf';
import { rateLimit, clientKey } from '@/lib/rateLimit';
import { config, envInt } from '@/lib/config';
import {
  analyzeAiPage,
  assessLlms,
  buildAiReadiness,
  judgeProbe,
  parseRobotsTxt,
  robotsDecision,
  BASELINE_UA,
  PROBE_AGENTS,
  type LlmsResult,
  type ProbeSummary,
} from '@/lib/aiReadiness';


// Puppeteer needs the Node runtime (matches serverExternalPackages in next.config.ts).
export const runtime = 'nodejs';
// Lighthouse runs in parallel with the browser, so the slowest leg bounds the scan.
export const maxDuration = 120;

/* ------------------------------------------------------------------ */
/*  Text + URL helpers                                                 */
/* ------------------------------------------------------------------ */

const NON_DESCRIPTIVE = new Set([
  'click here', 'here', 'read more', 'more', 'link', 'this', 'this page',
  'learn more', 'details', 'continue', 'go', 'download', 'view',
]);

function resolveUrl(href: string, base: string | null): string | null {
  if (!href) return null;
  try {
    return base ? new URL(href, base).href : new URL(href).href;
  } catch {
    return null;
  }
}

function classifyLink(href: string, resolved: string | null, baseHost: string | null) {
  const h = href.trim();
  if (h.startsWith('#')) return 'anchor';
  if (/^mailto:/i.test(h)) return 'mailto';
  if (/^tel:/i.test(h)) return 'tel';
  if (/^javascript:/i.test(h)) return 'js';
  if (!resolved) return 'external';
  if (!baseHost) return 'external';
  try {
    return new URL(resolved).hostname === baseHost ? 'internal' : 'external';
  } catch {
    return 'external';
  }
}

// Approximate Arial advance widths (ratio of font-size) for SERP pixel-width estimate.
const CHAR_W: Record<string, number> = {
  ' ': 0.28, i: 0.27, l: 0.27, I: 0.32, j: 0.27, f: 0.33, t: 0.33, r: 0.36,
  m: 0.83, w: 0.72, W: 0.92, M: 0.83, '.': 0.28, ',': 0.28,
};
function pixelWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) {
    const ratio = CHAR_W[ch] ?? (ch === ch.toUpperCase() && ch !== ch.toLowerCase() ? 0.67 : 0.52);
    w += ratio * fontSize;
  }
  return Math.round(w);
}

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const trimmed = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = trimmed.match(/[aeiouy]{1,2}/g);
  return m ? m.length : 1;
}
function fleschReadingEase(text: string): number | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 20) return null;
  const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) || []).length);
  const syllables = words.reduce((s, w) => s + countSyllables(w), 0);
  const score = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function parseRobots(robotsStr: string | null, xRobots: string | null) {
  const combined = [robotsStr, xRobots].filter(Boolean).join(', ').toLowerCase();
  return {
    raw: robotsStr || null,
    xRobotsTag: xRobots || null,
    index: !/\bnoindex\b/.test(combined),
    follow: !/\bnofollow\b/.test(combined),
    noarchive: /\bnoarchive\b/.test(combined),
    nosnippet: /\bnosnippet\b/.test(combined),
    noimageindex: /\bnoimageindex\b/.test(combined),
    maxSnippet: (combined.match(/max-snippet:\s*(-?\d+)/) || [])[1] ?? null,
    maxImagePreview: (combined.match(/max-image-preview:\s*(\w+)/) || [])[1] ?? null,
    unavailableAfter: (combined.match(/unavailable_after:\s*([^,]+)/) || [])[1] ?? null,
  };
}

/* ------------------------------------------------------------------ */
/*  Structured-data validation (top schema.org types)                  */
/* ------------------------------------------------------------------ */

const SCHEMA_SPEC: Record<string, { required: string[]; recommended: string[] }> = {
  Article: { required: ['headline'], recommended: ['image', 'datePublished', 'author', 'dateModified', 'publisher'] },
  NewsArticle: { required: ['headline'], recommended: ['image', 'datePublished', 'author', 'dateModified', 'publisher'] },
  BlogPosting: { required: ['headline'], recommended: ['image', 'datePublished', 'author', 'dateModified', 'publisher'] },
  Product: { required: ['name'], recommended: ['image', 'description', 'offers', 'review', 'aggregateRating', 'brand', 'sku'] },
  Offer: { required: ['price', 'priceCurrency'], recommended: ['availability', 'url'] },
  FAQPage: { required: ['mainEntity'], recommended: [] },
  BreadcrumbList: { required: ['itemListElement'], recommended: [] },
  Recipe: { required: ['name', 'image'], recommended: ['recipeIngredient', 'recipeInstructions', 'aggregateRating', 'author', 'datePublished'] },
  Organization: { required: ['name'], recommended: ['logo', 'url', 'sameAs', 'contactPoint'] },
  WebSite: { required: ['name', 'url'], recommended: ['potentialAction'] },
  Event: { required: ['name', 'startDate', 'location'], recommended: ['endDate', 'offers', 'image', 'description'] },
  LocalBusiness: { required: ['name', 'address'], recommended: ['telephone', 'openingHours', 'geo', 'priceRange'] },
  VideoObject: { required: ['name', 'thumbnailUrl', 'uploadDate'], recommended: ['description', 'duration', 'contentUrl'] },
  Review: { required: ['reviewRating', 'author'], recommended: ['itemReviewed', 'datePublished'] },
  Person: { required: ['name'], recommended: ['url', 'image', 'sameAs', 'jobTitle'] },
};
function validateSchema(obj: any) {
  const t = Array.isArray(obj?.['@type']) ? obj['@type'][0] : obj?.['@type'];
  const type = t || 'Unknown';
  const spec = SCHEMA_SPEC[type];
  if (!spec) return { type, requiredMissing: [], recommendedMissing: [], richResultEligible: null, known: false };
  const has = (k: string) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '';
  const requiredMissing = spec.required.filter((k) => !has(k));
  const recommendedMissing = spec.recommended.filter((k) => !has(k));
  return { type, requiredMissing, recommendedMissing, richResultEligible: requiredMissing.length === 0, known: true };
}
function flattenSchema(parsed: any[]): any[] {
  const out: any[] = [];
  const visit = (o: any) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(visit);
    if (Array.isArray(o['@graph'])) o['@graph'].forEach(visit);
    if (o['@type']) out.push(o);
  };
  parsed.forEach(visit);
  return out;
}

/* ------------------------------------------------------------------ */
/*  Security header matrix                                             */
/* ------------------------------------------------------------------ */

const HEADER_SPEC: { key: string; label: string; risk: string; info?: boolean }[] = [
  { key: 'content-security-policy', label: 'Content-Security-Policy', risk: 'Restricts resource origins — primary XSS / injection defence.' },
  { key: 'strict-transport-security', label: 'Strict-Transport-Security', risk: 'Forces HTTPS on every request, blocking SSL-strip attacks.' },
  { key: 'x-frame-options', label: 'X-Frame-Options', risk: 'Controls framing — prevents clickjacking.' },
  { key: 'x-content-type-options', label: 'X-Content-Type-Options', risk: 'Stops MIME-type sniffing of responses.' },
  { key: 'referrer-policy', label: 'Referrer-Policy', risk: 'Limits how much referrer URL leaks to other origins.' },
  { key: 'permissions-policy', label: 'Permissions-Policy', risk: 'Restricts powerful browser features (camera, geolocation…).' },
  { key: 'server', label: 'Server', risk: 'Software/version disclosure — aids targeted attacks.', info: true },
  { key: 'x-powered-by', label: 'X-Powered-By', risk: 'Framework/version disclosure — should be removed.', info: true },
];


/* ================================================================== */
/*  Stage 1 — acquire HTML (headless Chromium, or pasted source)       */
/* ================================================================== */

interface Acquired {
  type: 'url' | 'html';
  targetUrl: string;
  finalUrl: string | null;
  html: string;
  rawSource: string;
  responseHeaders: Record<string, string>;
  cookies: { name: string; secure: boolean; httpOnly: boolean; sameSite: string | null }[];
  statusCode: number;
  httpVersion: string | null;
  responseTimeMs: number | null;
  ttfbMs: number | null;
  redirectChain: { url: string; status: number | null }[];
  preview: string | null;
}

function normalizeUrl(url: string) {
  const t = url.trim();
  if (/^https?:\/\//i.test(t)) return t;
  return (t.startsWith('localhost') || t.startsWith('127.0.0.1') ? 'http://' : 'https://') + t;
}

async function acquire(type: 'url' | 'html', targetUrl: string, htmlContent: string): Promise<Acquired> {
  let finalUrl: string | null = null;
  let html = '';
  let rawSource = '';
  let responseHeaders: Record<string, string> = {};
  let cookies: Acquired['cookies'] = [];
  let statusCode = 0;
  let httpVersion: string | null = null;
  let responseTimeMs: number | null = null;
  let ttfbMs: number | null = null;
  let redirectChain: Acquired['redirectChain'] = [];
  let preview: string | null = null;

  if (type === 'html') {
    html = htmlContent;
    rawSource = htmlContent;
  } else {
      let browser: any;
      try {
        browser = await puppeteer.launch({
          headless: true,
          // Set PUPPETEER_EXECUTABLE_PATH to use a system Chromium (the Docker image does).
          executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
        });
        const page = await browser.newPage();
        // SSRF guard: every request the page makes (navigation, redirect hops, fetch/XHR,
        // images, scripts) must target the public internet.
        let blockedNavigation: string | null = null;
        await page.setRequestInterception(true);
        page.on('request', (req: any) => {
          assertPublicUrl(req.url(), { inline: true }).then(
            () => req.continue(),
            (err: Error) => {
              if (req.isNavigationRequest() && req.frame() === page.mainFrame()) blockedNavigation = err.message;
              req.abort('blockedbyclient');
            }
          );
        });
        await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
        await page.setUserAgent(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        );

        // domcontentloaded (fast, reliable). networkidle2 hangs on ad/analytics-heavy
        // sites and would fail the whole scan; we only need the DOM (PSI provides shots).
        const t0 = Date.now();
        let response: any = null;
        try {
          response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: config.pageTimeoutMs() });
        } catch (navErr: any) {
          const msg = String(navErr?.message || '');
          // A real network failure means no page loaded at all. Scoring Chrome's own
          // error page would produce a convincing but fake report, so fail clearly.
          const netErr = msg.match(/net::(ERR_[A-Z_]+)/);
          if (netErr) throw new UnreachableError(describeNetError(netErr[1]));
          // Slow/never-idle page — proceed with whatever loaded rather than hard-failing.
          console.warn('Navigation slow, continuing best-effort:', msg);
        }
        if (blockedNavigation) throw new BlockedUrlError(`Blocked: ${blockedNavigation}`);
        // Best-effort settle for JS-rendered content — never fatal.
        await page.waitForNetworkIdle({ idleTime: 600, timeout: 7000 }).catch(() => {});
        responseTimeMs = Date.now() - t0;

        // Headers from the *final* navigation response (survives redirects). Normalize keys + array values.
        const rawHeaders = response ? response.headers() : {};
        responseHeaders = Object.fromEntries(
          Object.entries(rawHeaders).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(', ') : String(v)])
        );
        finalUrl = response ? response.url() : targetUrl;
        statusCode = response ? response.status() : 0;
        rawSource = response ? await response.text().catch(() => '') : '';

        redirectChain = response
          ? response
              .request()
              .redirectChain()
              .map((r: any) => ({ url: r.url(), status: r.response()?.status() ?? null }))
              .concat([{ url: finalUrl as string, status: statusCode }])
          : [];

        // One round-trip for protocol + navigation timing.
        const navInfo: any = await page
          .evaluate(() => {
            const nav: any = (performance.getEntriesByType('navigation') || [])[0] || {};
            return {
              protocol: nav.nextHopProtocol || null,
              ttfb: nav.responseStart && nav.requestStart ? Math.round(nav.responseStart - nav.requestStart) : null,
            };
          })
          .catch(() => ({}));
        httpVersion = navInfo.protocol || null;
        ttfbMs = navInfo.ttfb ?? null;

        try {
          cookies = (await page.cookies()).map((c: any) => ({
            name: c.name,
            secure: !!c.secure,
            httpOnly: !!c.httpOnly,
            sameSite: c.sameSite || null,
          }));
        } catch {}

        // Rendered previews come from Lighthouse (accurate per-device), so we skip
        // capturing our own screenshots here and only read the DOM for analysis.
        // Early viewport capture so the live scan has a page to show within seconds;
        // Lighthouse's per-device screenshots replace it when they arrive.
        try {
          const shot = await page.screenshot({ type: 'jpeg', quality: 62, encoding: 'base64' });
          preview = `data:image/jpeg;base64,${shot}`;
        } catch {}
        html = await page.content();
      } catch (e: any) {
        if (e instanceof BlockedUrlError || e instanceof UnreachableError) throw e;
        console.error('Puppeteer Error:', e);
        throw new Error(`Headless browser failed: ${e.message}`);
      } finally {
        if (browser) await browser.close();
      }
  }
  return { type, targetUrl, finalUrl, html, rawSource, responseHeaders, cookies, statusCode, httpVersion, responseTimeMs, ttfbMs, redirectChain, preview };
}

/* ================================================================== */
/*  Stage 2 — on-page analysis (cheerio, synchronous, fast)            */
/* ================================================================== */

function analyzeHtml(acq: Acquired) {
  const { type, targetUrl, finalUrl, html, rawSource, responseHeaders, cookies, statusCode, httpVersion, responseTimeMs, ttfbMs, redirectChain, preview } = acq;

    const $ = cheerio.load(html);
    const baseUrl = finalUrl || (type === 'url' ? targetUrl : null);
    let baseHost: string | null = null;
    try {
      if (baseUrl) baseHost = new URL(baseUrl).hostname;
    } catch {}

    /* ---------- Title / description ---------- */
    const titleText = ($('title').first().text() || $('meta[property="og:title"]').attr('content') || '').trim();
    const descText = ($('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '').trim();
    const title = { text: titleText, charCount: titleText.length, pixelWidth: pixelWidth(titleText, 20) };
    const description = { text: descText, charCount: descText.length, pixelWidth: pixelWidth(descText, 14) };

    /* ---------- Full meta map + social ---------- */
    const fullMeta: Record<string, string> = {};
    $('meta').each((_, el) => {
      const name = $(el).attr('name') || $(el).attr('property') || $(el).attr('itemprop') || $(el).attr('http-equiv');
      const content = $(el).attr('content');
      if (name && content) fullMeta[name] = content;
    });

    const social = {
      ogTitle: fullMeta['og:title'] || titleText,
      ogDescription: fullMeta['og:description'] || descText,
      ogImage: resolveUrl(fullMeta['og:image'] || '', baseUrl) || fullMeta['og:image'] || '',
      ogType: fullMeta['og:type'] || '',
      ogSiteName: fullMeta['og:site_name'] || '',
      twitterCard: fullMeta['twitter:card'] || '',
      twitterTitle: fullMeta['twitter:title'] || fullMeta['og:title'] || titleText,
      twitterDescription: fullMeta['twitter:description'] || fullMeta['og:description'] || descText,
      twitterImage: resolveUrl(fullMeta['twitter:image'] || '', baseUrl) || fullMeta['twitter:image'] || '',
      twitterSite: fullMeta['twitter:site'] || '',
    };

    /* ---------- Canonical / robots / i18n / technical ---------- */
    const canonicalHref = $('link[rel="canonical"]').attr('href') || null;
    const canonicalResolved = resolveUrl(canonicalHref || '', baseUrl);
    const canonical = {
      href: canonicalHref,
      resolved: canonicalResolved,
      isSelf: !!canonicalResolved && !!baseUrl && canonicalResolved.replace(/\/$/, '') === baseUrl.replace(/\/$/, ''),
      isAbsolute: !!canonicalHref && /^https?:\/\//i.test(canonicalHref),
      count: $('link[rel="canonical"]').length,
    };

    const robotsMeta = $('meta[name="robots"]').attr('content') || null;
    const robots = parseRobots(robotsMeta, responseHeaders['x-robots-tag'] || null);

    const hreflangEntries: { lang: string; href: string }[] = [];
    $('link[rel="alternate"][hreflang]').each((_, el) => {
      const lang = $(el).attr('hreflang') || '';
      const href = $(el).attr('href') || '';
      if (lang) hreflangEntries.push({ lang, href });
    });
    const validLang = /^([a-z]{2}(-[a-z0-9]{2,8})?|x-default)$/i;
    const hreflang = {
      entries: hreflangEntries,
      hasXDefault: hreflangEntries.some((e) => e.lang.toLowerCase() === 'x-default'),
      hasSelfReference: hreflangEntries.some((e) => resolveUrl(e.href, baseUrl) === (canonicalResolved || baseUrl)),
      invalidCodes: hreflangEntries.filter((e) => !validLang.test(e.lang)).map((e) => e.lang),
    };

    const faviconHref =
      $('link[rel~="icon"]').first().attr('href') ||
      $('link[rel="shortcut icon"]').first().attr('href') ||
      (baseHost ? '/favicon.ico' : null);

    /* ---------- Headings outline ---------- */
    const headingTree: { level: number; text: string }[] = [];
    let emptyHeadings = 0;
    $('h1, h2, h3, h4, h5, h6').each((_, el) => {
      const level = parseInt(el.tagName.substring(1), 10);
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (!text) emptyHeadings++;
      headingTree.push({ level, text: text || '(empty)' });
    });
    const skipped: { from: number; to: number }[] = [];
    for (let i = 1; i < headingTree.length; i++) {
      if (headingTree[i].level - headingTree[i - 1].level > 1) {
        skipped.push({ from: headingTree[i - 1].level, to: headingTree[i].level });
      }
    }
    const h1Count = headingTree.filter((h) => h.level === 1).length;
    const headings = {
      tree: headingTree,
      counts: [1, 2, 3, 4, 5, 6].map((l) => ({ level: l, count: headingTree.filter((h) => h.level === l).length })),
      missingH1: h1Count === 0,
      multipleH1: h1Count > 1,
      skipped,
      emptyHeadings,
    };

    /* ---------- Content stats ---------- */
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const wordCount = bodyText ? bodyText.split(/\s+/).length : 0;
    const htmlLength = html.length;
    const densityRatio = htmlLength > 0 ? (bodyText.length / htmlLength) * 100 : 0;
    const sentenceCount = Math.max(1, (bodyText.match(/[.!?]+(\s|$)/g) || []).length);
    const content = {
      wordCount,
      htmlLength,
      textLength: bodyText.length,
      densityRatio: Number(densityRatio.toFixed(2)),
      fleschReadingEase: fleschReadingEase(bodyText),
      avgWordsPerSentence: wordCount ? Math.round(wordCount / sentenceCount) : 0,
      thinContent: wordCount < 200,
    };

    /* ---------- Link inventory ---------- */
    const linkItems: any[] = [];
    const linkTotals = { internal: 0, external: 0, anchor: 0, mailto: 0, tel: 0, js: 0, nofollow: 0, empty: 0, nonDescriptive: 0 };
    $('a').each((_, el) => {
      const href = ($(el).attr('href') || '').trim();
      const anchorText = $(el).text().replace(/\s+/g, ' ').trim();
      const rel = $(el).attr('rel') || '';
      const target = $(el).attr('target') || '';
      if (!href) {
        linkTotals.empty++;
        if (linkItems.length < 500) linkItems.push({ href: '', resolved: null, anchorText, rel, target, type: 'empty', nonDescriptive: true, status: null });
        return;
      }
      const resolved = resolveUrl(href, baseUrl);
      const linkType = classifyLink(href, resolved, baseHost);
      const nonDescriptive = !anchorText || NON_DESCRIPTIVE.has(anchorText.toLowerCase()) || /^https?:\/\//i.test(anchorText);
      (linkTotals as any)[linkType] = ((linkTotals as any)[linkType] || 0) + 1;
      if (/nofollow/i.test(rel)) linkTotals.nofollow++;
      if (nonDescriptive && (linkType === 'internal' || linkType === 'external')) linkTotals.nonDescriptive++;
      if (linkItems.length < 500) linkItems.push({ href, resolved, anchorText, rel, target, type: linkType, nonDescriptive, status: null });
    });
    const links = {
      total: $('a').length,
      internal: linkTotals.internal,
      external: linkTotals.external,
      nofollow: linkTotals.nofollow,
      empty: linkTotals.empty,
      nonDescriptive: linkTotals.nonDescriptive,
      hasBaseUrl: !!baseHost,
      items: linkItems,
    };

    /* ---------- Image audit ---------- */
    const imageItems: any[] = [];
    const imagesMissingAlt: string[] = [];
    let missingAlt = 0;
    let missingDims = 0;
    $('img').each((_, el) => {
      const $el = $(el);
      const src = $el.attr('src') || $el.attr('data-src') || '';
      const altAttr = $el.attr('alt');
      const hasAlt = altAttr !== undefined;
      const isDecorative = altAttr === '';
      const width = $el.attr('width') || null;
      const height = $el.attr('height') || null;
      const dimsMissing = !width || !height;
      const loading = $el.attr('loading') || null;
      if (!hasAlt) {
        missingAlt++;
        if (imagesMissingAlt.length < 50) imagesMissingAlt.push($.html(el).replace(/\s+/g, ' ').trim());
      }
      if (dimsMissing) missingDims++;
      if (imageItems.length < 200)
        imageItems.push({
          src: resolveUrl(src, baseUrl) || src,
          alt: altAttr ?? null,
          hasAlt,
          isDecorative,
          width,
          height,
          missingDims: dimsMissing,
          loading,
        });
    });
    const images = { total: $('img').length, missingAlt, missingDims, items: imageItems, missingAltExtracts: imagesMissingAlt };

    /* ---------- Structured data ---------- */
    const jsonLdScripts: { raw: string; parsed: any[]; validation: any[] }[] = [];
    const jsonLdObjects: any[] = [];
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const raw = $(el).html()?.trim() || '';
        const parsedData = JSON.parse(raw || '{}');
        const parsed = Array.isArray(parsedData) ? parsedData : [parsedData];
        if (parsed.length > 0 && Object.keys(parsed[0]).length > 0) {
          const validation = flattenSchema(parsed).map(validateSchema);
          jsonLdScripts.push({ raw, parsed, validation });
          jsonLdObjects.push(...parsed);
        }
      } catch {}
    });
    const schema = {
      jsonLdScripts,
      jsonLdObjects,
      hasMicrodata: $('[itemscope]').length > 0,
      hasRdfa: $('[typeof], [vocab]').length > 0,
      microdataCount: $('[itemscope]').length,
    };

    /* ---------- Landmarks ---------- */
    const landmarks = {
      hasMain: $('main').length > 0,
      hasNav: $('nav').length > 0,
      hasFooter: $('footer').length > 0,
      hasHeader: $('header').length > 0,
      hasArticle: $('article').length > 0,
      hasAside: $('aside').length > 0,
    };

    /* ---------- Technical / rendered ---------- */
    const doctype = /<!doctype html>/i.test(rawSource.trimStart().slice(0, 120));
    const isHttps = !!baseUrl && baseUrl.startsWith('https://');
    const rawText = type === 'url' && rawSource ? cheerio.load(rawSource)('body').text().replace(/\s+/g, ' ').trim() : bodyText;
    const rendered = {
      rawTextLength: rawText.length,
      renderedTextLength: bodyText.length,
      jsDependent: type === 'url' && bodyText.length > rawText.length * 1.5 && rawText.length < bodyText.length - 500,
    };

    /* ---------- Security ---------- */
    const mixedContent: string[] = [];
    if (isHttps) {
      const re = /\b(?:src|href)\s*=\s*["'](http:\/\/[^"']+)["']/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html)) && mixedContent.length < 30) {
        if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(m[1])) mixedContent.push(m[1]);
      }
    }
    const insecureForms = $('form[action^="http:"]').length > 0;
    const protocolRelativeLinks = (html.match(/\b(?:src|href)\s*=\s*["']\/\//gi) || []).length;

    const headers: Record<string, { value: string | null; present: boolean; risk: string; info: boolean }> = {};
    for (const spec of HEADER_SPEC) {
      const value = responseHeaders[spec.key] ?? null;
      headers[spec.label] = { value, present: !!value, risk: spec.risk, info: !!spec.info };
    }
    const security = {
      https: isHttps,
      mixedContent,
      insecureForms,
      protocolRelativeLinks,
      headers,
      cookies,
      tls: null,
      available: type === 'url',
    };

    /* ---------- Indexability verdict ---------- */
    let indexable = true;
    let indexReason = 'Indexable — eligible to appear in search results.';
    if (!robots.index) {
      indexable = false;
      indexReason = 'Blocked: noindex directive present.';
    } else if (canonical.resolved && !canonical.isSelf && type === 'url') {
      indexable = true;
      indexReason = `Canonical points elsewhere (${canonical.resolved}).`;
    }
    const indexability = { indexable, reason: indexReason };

    const payload = {
      meta: {
        type,
        targetUrl,
        finalUrl: finalUrl || targetUrl,
        statusCode,
        httpVersion,
        responseTimeMs,
        ttfbMs,
        pageWeightBytes: rawSource ? Buffer.byteLength(rawSource) : html.length,
        host: baseHost,
        preview,
      },
      redirectChain,
      indexability,
      seo: {
        title,
        description,
        canonical,
        robots,
        lang: $('html').attr('lang') || null,
        charset: $('meta[charset]').attr('charset') || (fullMeta['content-type'] || '').match(/charset=([\w-]+)/)?.[1] || null,
        viewport: $('meta[name="viewport"]').attr('content') || null,
        doctype,
        favicon: resolveUrl(faviconHref || '', baseUrl) || faviconHref,
        themeColor: $('meta[name="theme-color"]').attr('content') || null,
        manifest: $('link[rel="manifest"]').attr('href') || null,
        headings,
        content,
        hreflang,
      },
      links,
      images,
      fullMeta,
      social,
      schema,
      landmarks,
      security,
      rendered,
      title: titleText,
      description: descText,
    };
    return { payload, baseUrl, baseHost };
}

/* ================================================================== */
/*  Stage 3 — network checks, run in parallel                          */
/* ================================================================== */

interface RobotsLoad {
  payload: { fetched: boolean; allowed: boolean | null; sitemaps: string[]; sitemapCheck: any };
  /** raw robots.txt: '' when the site has none (everything allowed), null when it could not be read */
  text: string | null;
}

async function loadRobots(type: 'url' | 'html', baseUrl: string | null, baseHost: string | null): Promise<RobotsLoad> {
  const out: RobotsLoad = { payload: { fetched: false, allowed: null, sitemaps: [], sitemapCheck: null }, text: null };
  if (type !== 'url' || !baseUrl || !baseHost) return out;
  let origin: string;
  let path = '/';
  try {
    const u = new URL(baseUrl);
    origin = u.origin;
    path = u.pathname + u.search;
  } catch {
    return out;
  }
  const headers = { 'User-Agent': BASELINE_UA, Accept: 'text/plain,*/*;q=0.5' };
  try {
    const r = await safeFetch(`${origin}/robots.txt`, { headers, maxBytes: config.maxRobotsBytes(), timeoutMs: config.fetchTimeoutMs() });
    const looksHtml = /^\s*<(!doctype|html)/i.test(r.text);
    if (r.status >= 200 && r.status < 300 && !looksHtml) {
      const parsed = parseRobotsTxt(r.text);
      out.text = r.text;
      out.payload = { ...out.payload, fetched: true, allowed: robotsDecision(parsed.groups, 'googlebot', path).allowed, sitemaps: parsed.sitemaps };
    } else if (r.status >= 400 && r.status < 500) {
      // RFC 9309: a missing robots.txt means no restrictions.
      out.text = '';
      out.payload.allowed = true;
    }
  } catch {
    /* unreadable: leave as unknown */
  }

  // Sitemap: the first one robots.txt lists, else the conventional location.
  const listed = out.payload.sitemaps[0] || null;
  let smUrl = `${origin}/sitemap.xml`;
  if (listed) {
    try {
      smUrl = new URL(listed, origin).href;
    } catch {}
  }
  try {
    const sm = await safeFetch(smUrl, { headers, maxBytes: config.maxSitemapBytes(), timeoutMs: config.fetchTimeoutMs() });
    const ok2xx = sm.status >= 200 && sm.status < 300;
    const isGz = /\.gz(\?|$)/i.test(smUrl);
    out.payload.sitemapCheck = {
      url: smUrl,
      status: sm.status,
      ok: ok2xx && (isGz || /<urlset|<sitemapindex/i.test(sm.text)),
      isIndex: /<sitemapindex/i.test(sm.text),
      urlCount: (sm.text.match(/<loc>/gi) || []).length,
      listedInRobots: !!listed,
    };
  } catch {
    out.payload.sitemapCheck = { url: smUrl, status: null, ok: false, isIndex: false, urlCount: 0, listedInRobots: !!listed };
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  AI readiness: llms.txt, bot probe, page signals                    */
/* ------------------------------------------------------------------ */

async function fetchLlms(origin: string): Promise<LlmsResult> {
  const url = `${origin}/llms.txt`;
  try {
    const r = await safeFetch(url, { headers: { 'User-Agent': BASELINE_UA }, maxBytes: config.maxTextFileBytes(), timeoutMs: config.fetchTimeoutMs() });
    return assessLlms(url, r.status, r.text, r.headers.get('content-type'));
  } catch {
    return assessLlms(url, null, null, null);
  }
}

/** Request the page as GPTBot, ClaudeBot and PerplexityBot and compare with a normal browser request. */
async function probeBots(pageUrl: string): Promise<ProbeSummary> {
  const statusFor = async (ua: string) => {
    try {
      const r = await safeFetch(pageUrl, { headers: { 'User-Agent': ua, Accept: 'text/html,*/*;q=0.5' }, maxBytes: 0, timeoutMs: config.fetchTimeoutMs() });
      return { status: r.status as number | null };
    } catch (e: any) {
      return { status: null as number | null, note: e?.message as string | undefined };
    }
  };
  const [base, ...bots] = await Promise.all([statusFor(BASELINE_UA), ...PROBE_AGENTS.map((a) => statusFor(a.ua))]);
  return {
    checked: true,
    baseline: base.status,
    results: PROBE_AGENTS.map((a, i) => judgeProbe(a.bot, bots[i].status, base.status, bots[i].note)),
  };
}

async function buildAi(acq: Acquired, type: 'url' | 'html', baseUrl: string | null, rendered: any, robots: RobotsLoad) {
  const page = analyzeAiPage(acq.html, {
    rendered,
    xRobotsTag: acq.responseHeaders['x-robots-tag'] || null,
    lastModified: acq.responseHeaders['last-modified'] || null,
  });
  let llms = assessLlms(null, null, null, null);
  let probe: ProbeSummary = { checked: false, baseline: null, results: [] };
  let path = '/';
  if (type === 'url' && baseUrl) {
    try {
      const u = new URL(baseUrl);
      path = u.pathname + u.search;
      [llms, probe] = await Promise.all([fetchLlms(u.origin), probeBots(baseUrl)]);
    } catch {}
  }
  return buildAiReadiness({ page, robotsText: robots.text, path, llms, probe });
}

async function validateW3C(type: 'url' | 'html', rawSource: string, html: string) {
  let w3cData: any = null;
    const w3cSource = rawSource || html;
    if (w3cSource) {
      try {
        const postRes = await fetch('https://validator.w3.org/nu/?out=json', {
          method: 'POST',
          headers: {
            // W3C asks automated clients to identify themselves.
            'User-Agent': 'Sightline/1.0 (HTML validation client)',
            'Content-Type': 'text/html; charset=utf-8',
            Accept: 'application/json',
          },
          body: w3cSource,
          signal: AbortSignal.timeout(config.validatorTimeoutMs()),
        }).catch(() => null);
        if (postRes && postRes.ok) {
          w3cData = await postRes.json().catch(() => null);
          if (w3cData) w3cData.validatedAgainst = type === 'url' ? 'rendered-source' : 'pasted-html';
        } else if (postRes) {
          w3cData = { unavailable: true, status: postRes.status };
        }
      } catch (e) {
        console.error('W3C validation failed:', e);
      }
    }
  return w3cData;
}

type Send = (e: ScanEvent) => void;

/** Lighthouse via PageSpeed Insights: one request per strategy, streamed as each lands. */
async function runPsi(targetUrl: string, send: Send) {
  const state: any = { failed: false, pending: true, mobile: null, desktop: null };
  const ids: Record<'mobile' | 'desktop', StageId> = { mobile: 'lighthouse:mobile', desktop: 'lighthouse:desktop' };
  const apiKey = process.env.GOOGLE_PAGESPEED_API_KEY;
  if (!apiKey) {
    for (const s of ['mobile', 'desktop'] as const) send({ t: 'stage', id: ids[s], status: 'error', note: 'No PageSpeed API key' });
    send({ t: 'patch', data: { psiResults: { failed: true, errorMsg: 'Lighthouse failed: missing GOOGLE_PAGESPEED_API_KEY in backend.', mobile: null, desktop: null } } });
    return;
  }
  const urlBase = `https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}&category=performance&category=accessibility&category=best-practices&category=seo&key=${apiKey}`;

        const getAudits = (data: any, catName: string) => {
          const refs = data.lighthouseResult?.categories?.[catName]?.auditRefs || [];
          const weights: Record<string, number> = {};
          refs.forEach((r: any) => (weights[r.id] = r.weight || 0));
          return Object.values(data.lighthouseResult?.audits || {})
            .filter((a: any) => refs.some((ref: any) => ref.id === a.id))
            .map((a: any) => ({
              id: a.id,
              title: a.title,
              description: a.description,
              score: a.score,
              scoreDisplayMode: a.scoreDisplayMode,
              displayValue: a.displayValue,
              weight: weights[a.id] || 0,
              details: a.details || null,
            }));
        };

        // Located findings — failing audits whose elements have on-page coordinates,
        // for the X-Ray overlay. Coords are in the full-page-screenshot space.
        const locatedFindings = (data: any) => {
          const lr = data.lighthouseResult;
          const fpsNodes = lr?.fullPageScreenshot?.nodes || {};
          const refToCat: Record<string, string> = {};
          for (const [cat, label] of [["performance", "Performance"], ["accessibility", "Accessibility"], ["best-practices", "Best practices"], ["seo", "SEO"]] as const) {
            (lr?.categories?.[cat]?.auditRefs || []).forEach((ref: any) => (refToCat[ref.id] = label));
          }
          const out: any[] = [];
          const seen = new Set<string>();
          for (const audit of Object.values(lr?.audits || {}) as any[]) {
            if (audit.score === null || audit.score >= 0.9) continue;
            const items = audit.details?.items;
            if (!Array.isArray(items)) continue;
            for (const it of items) {
              const node = it.node || it.element || it.source?.node;
              const rect = node?.boundingRect || (node?.lhId && fpsNodes[node.lhId]);
              if (rect && (rect.width > 0 || rect.height > 0)) {
                const key = `${audit.id}`;
                if (seen.has(key)) break;
                seen.add(key);
                out.push({
                  id: audit.id,
                  title: audit.title,
                  category: refToCat[audit.id] || "Other",
                  score: audit.score,
                  displayValue: audit.displayValue || "",
                  snippet: (node.snippet || node.selector || "").slice(0, 160),
                  rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
                });
                break;
              }
            }
          }
          return out.slice(0, 24);
        };

        const parseMetrics = (data: any) => {
          if (!data || data.error || !data.lighthouseResult) return null;
          const a = data.lighthouseResult.audits || {};
          const cats = data.lighthouseResult.categories || {};
          const fps = data.lighthouseResult.fullPageScreenshot?.screenshot;
          const catScore = (c: any) => (c && c.score != null ? Math.round(c.score * 100) : null);
          return {
            performance: { score: catScore(cats.performance), audits: getAudits(data, 'performance') },
            accessibility: { score: catScore(cats.accessibility), audits: getAudits(data, 'accessibility') },
            bestPractices: { score: catScore(cats['best-practices']), audits: getAudits(data, 'best-practices') },
            seo: { score: catScore(cats.seo), audits: getAudits(data, 'seo') },
            vitals: {
              lcp: a['largest-contentful-paint']?.numericValue ?? null,
              lcpDisplay: a['largest-contentful-paint']?.displayValue ?? null,
              cls: a['cumulative-layout-shift']?.numericValue ?? null,
              clsDisplay: a['cumulative-layout-shift']?.displayValue ?? null,
              fcp: a['first-contentful-paint']?.numericValue ?? null,
              fcpDisplay: a['first-contentful-paint']?.displayValue ?? null,
              tbt: a['total-blocking-time']?.numericValue ?? null,
              tbtDisplay: a['total-blocking-time']?.displayValue ?? null,
              tti: a['interactive']?.numericValue ?? null,
              ttiDisplay: a['interactive']?.displayValue ?? null,
              speedIndex: a['speed-index']?.numericValue ?? null,
              speedIndexDisplay: a['speed-index']?.displayValue ?? null,
            },
            filmstrip: a['screenshot-thumbnails']?.details?.items || [],
            crux: data.loadingExperience?.metrics || null,
            cruxOverall: data.loadingExperience?.overall_category || null,
            // final-screenshot is a single clean viewport frame (what PSI shows); fullPageScreenshot
            // stitches scroll captures and smears on animated pages, so it's only a fallback.
            screenshot: a['final-screenshot']?.details?.data || fps?.data || null,
            // X-Ray: full-page shot + its pixel dims + located problem markers
            xray: fps?.data
              ? { shot: fps.data, width: fps.width, height: fps.height, findings: locatedFindings(data) }
              : null,
          };
        };

  const errors: string[] = [];
  let remaining = 2;
  await Promise.all(
    (['mobile', 'desktop'] as const).map(async (strategy) => {
      const t0 = Date.now();
      send({ t: 'stage', id: ids[strategy], status: 'running' });
      try {
        const res = await fetch(`${urlBase}&strategy=${strategy}`, { signal: AbortSignal.timeout(config.psiTimeoutMs()) });
        const json = await res.json();
        if (json.error) throw new Error(json.error.message);
        const parsed = parseMetrics(json);
        if (!parsed) throw new Error('No usable Lighthouse result.');
        state[strategy] = parsed;
        send({ t: 'stage', id: ids[strategy], status: 'done', ms: Date.now() - t0 });
      } catch (err: any) {
        errors.push(err?.message || String(err));
        send({ t: 'stage', id: ids[strategy], status: 'error', ms: Date.now() - t0, note: err?.message });
      }
      remaining--;
      state.pending = remaining > 0;
      if (!remaining && !state.mobile && !state.desktop) {
        state.failed = true;
        state.errorMsg = `Lighthouse failed: ${errors[0] || 'no result'}`;
      }
      send({ t: 'patch', data: { psiResults: { ...state } } });
    })
  );
}

/* ================================================================== */
/*  Handler — NDJSON stream of stage + patch events                    */
/* ================================================================== */

class UnreachableError extends Error {}
function describeNetError(code: string): string {
  switch (code) {
    case 'ERR_NAME_NOT_RESOLVED': return "We couldn't find that address. Check the spelling of the domain.";
    case 'ERR_CONNECTION_REFUSED': return 'The site refused the connection. Is the server running?';
    case 'ERR_CONNECTION_TIMED_OUT': case 'ERR_TIMED_OUT': return 'The site took too long to answer.';
    case 'ERR_CERT_AUTHORITY_INVALID': case 'ERR_CERT_COMMON_NAME_INVALID': case 'ERR_CERT_DATE_INVALID': return "The site's HTTPS certificate is invalid, so browsers would warn visitors.";
    default: return "The page couldn't be loaded (" + code.replace('ERR_', '').toLowerCase().replace(/_/g, ' ') + ').';
  }
}
const MAX_HTML_CHARS = envInt('MAX_HTML_CHARS', 2_000_000, 10_000, 20_000_000);
// Each scan launches headless Chrome, so cap how many run at once.
const MAX_CONCURRENT_SCANS = envInt('SCAN_MAX_CONCURRENT', 3, 1, 50);
let activeScans = 0;
// Per-visitor cap: scans per window.
const RATE_LIMIT = envInt('SCAN_RATE_LIMIT', 10, 1, 10_000);
const RATE_WINDOW_MS = envInt('SCAN_RATE_WINDOW_MINUTES', 10, 1, 1440) * 60 * 1000;

export async function POST(req: Request) {
  const rl = rateLimit(clientKey(req), RATE_LIMIT, RATE_WINDOW_MS);
  if (!rl.ok) {
    return Response.json({ error: 'Too many scans from your address. Try again shortly.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } });
  }
  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const type: 'url' | 'html' = body?.type === 'html' ? 'html' : 'url';
  if (type === 'html' && !body.htmlContent) return Response.json({ error: 'HTML content is required' }, { status: 400 });
  if (type === 'url' && !body.url) return Response.json({ error: 'URL is required' }, { status: 400 });
  if (type === 'html' && (typeof body.htmlContent !== 'string' || body.htmlContent.length > MAX_HTML_CHARS)) {
    return Response.json({ error: `Pasted HTML must be text under ${(MAX_HTML_CHARS / 1_000_000).toFixed(MAX_HTML_CHARS % 1_000_000 ? 1 : 0)} MB.` }, { status: 413 });
  }
  const targetUrl = type === 'url' ? normalizeUrl(String(body.url).slice(0, 2048)) : 'Pasted HTML';
  if (type === 'url') {
    try {
      await assertPublicUrl(targetUrl);
    } catch (e) {
      const message = e instanceof BlockedUrlError ? e.message : 'That URL cannot be scanned.';
      return Response.json({ error: message }, { status: 400 });
    }
  }
  if (activeScans >= MAX_CONCURRENT_SCANS) {
    return Response.json({ error: 'Sightline is busy with other scans. Try again in a minute.' }, { status: 429, headers: { 'Retry-After': '30' } });
  }
  activeScans++;

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send: Send = (e) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(JSON.stringify(e) + '\n'));
        } catch {
          closed = true;
        }
      };
      async function timed<T>(id: StageId, fn: () => Promise<T>, note?: (r: T) => string | undefined): Promise<T> {
        const t0 = Date.now();
        send({ t: 'stage', id, status: 'running' });
        try {
          const r = await fn();
          send({ t: 'stage', id, status: 'done', ms: Date.now() - t0, note: note?.(r) });
          return r;
        } catch (e: any) {
          send({ t: 'stage', id, status: 'error', ms: Date.now() - t0, note: e?.message });
          throw e;
        }
      }

      try {
        // Lighthouse only needs the URL, so it starts now, in parallel with the browser.
        const psiTask =
          type === 'url'
            ? runPsi(targetUrl, send)
            : (async () => {
                for (const id of ['lighthouse:mobile', 'lighthouse:desktop'] as const) send({ t: 'stage', id, status: 'skipped', note: 'Needs a live URL' });
                send({ t: 'patch', data: { psiResults: { failed: true, errorMsg: 'Lighthouse and Core Web Vitals require a live URL.', mobile: null, desktop: null } } });
              })();

        const acq = await timed('browser', () => acquire(type, targetUrl, String(body.htmlContent || '')), (a) => (a.statusCode ? `HTTP ${a.statusCode}` : undefined));
        const { payload, baseUrl, baseHost } = await timed('onpage', async () => analyzeHtml(acq));
        send({ t: 'patch', data: payload as any });

        const robotsLoad = loadRobots(type, baseUrl, baseHost);
        let robotsTask: Promise<unknown>;
        if (type === 'url') {
          robotsTask = timed('robots', () => robotsLoad).then((r) => send({ t: 'patch', data: { robotsTxt: r.payload } }));
        } else {
          send({ t: 'stage', id: 'robots', status: 'skipped' });
          send({ t: 'patch', data: { robotsTxt: { fetched: false, allowed: null, sitemaps: [] } } });
          robotsTask = Promise.resolve();
        }
        const aiTask = timed(
          'ai',
          async () => buildAi(acq, type, baseUrl, (payload as any).rendered, await robotsLoad),
          (ai) => (ai.llms.found ? 'llms.txt found' : undefined)
        ).then((aiReadiness) => send({ t: 'patch', data: { aiReadiness } as any }))
          .catch(() => send({ t: 'patch', data: { aiReadiness: null } as any }));
        const w3cTask = timed('w3c', () => validateW3C(type, acq.rawSource, acq.html)).then((w3cData) => send({ t: 'patch', data: { w3cData } }));

        await Promise.allSettled([robotsTask, aiTask, w3cTask, psiTask]);
        send({ t: 'done' });
      } catch (e: any) {
        send({ t: 'error', message: e?.message || 'Failed to analyze page.' });
      } finally {
        closed = true;
        activeScans = Math.max(0, activeScans - 1);
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
