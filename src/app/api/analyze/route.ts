import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import puppeteer from 'puppeteer';

// Puppeteer needs the Node runtime (matches serverExternalPackages in next.config.ts).
export const runtime = 'nodejs';
// Must exceed page nav (≤45s) + 2× PageSpeed + robots.txt + W3C.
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
/*  Handler                                                            */
/* ================================================================== */

export async function POST(req: Request) {
  try {
    const { type, url, htmlContent } = await req.json();

    let targetUrl = 'Pasted HTML';
    let finalUrl: string | null = null;
    let html = '';
    let rawSource = '';
    let responseHeaders: Record<string, string> = {};
    let cookies: { name: string; secure: boolean; httpOnly: boolean; sameSite: string | null }[] = [];
    let statusCode = 0;
    let httpVersion: string | null = null;
    let responseTimeMs: number | null = null;
    let ttfbMs: number | null = null;
    let redirectChain: { url: string; status: number | null }[] = [];

    /* ---------- Acquire HTML ---------- */
    if (type === 'html') {
      if (!htmlContent) return NextResponse.json({ error: 'HTML content is required' }, { status: 400 });
      html = htmlContent;
      rawSource = htmlContent;
    } else {
      if (!url) return NextResponse.json({ error: 'URL is required' }, { status: 400 });
      targetUrl = url.trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        targetUrl = (targetUrl.startsWith('localhost') || targetUrl.startsWith('127.0.0.1') ? 'http://' : 'https://') + targetUrl;
      }

      let browser: any;
      try {
        browser = await puppeteer.launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
        });
        const page = await browser.newPage();
        await page.setUserAgent(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        );

        // domcontentloaded (fast, reliable). networkidle2 hangs on ad/analytics-heavy
        // sites and would fail the whole scan; we only need the DOM (PSI provides shots).
        const t0 = Date.now();
        let response: any = null;
        try {
          response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        } catch (navErr: any) {
          // Slow/never-idle page — proceed with whatever loaded rather than hard-failing.
          console.warn('Navigation slow, continuing best-effort:', navErr?.message);
        }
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
        html = await page.content();
      } catch (e: any) {
        console.error('Puppeteer Error:', e);
        return NextResponse.json({ error: `Headless browser failed: ${e.message}` }, { status: 500 });
      } finally {
        if (browser) await browser.close();
      }
    }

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

    /* ---------- robots.txt ---------- */
    let robotsTxt: any = { fetched: false, allowed: null, sitemaps: [] };
    if (type === 'url' && baseHost && !/localhost|127\.0\.0\.1/.test(baseHost)) {
      try {
        const origin = new URL(baseUrl as string).origin;
        const rRes = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(5000) }).catch(() => null);
        if (rRes && rRes.ok) {
          const txt = await rRes.text();
          const sitemaps = [...txt.matchAll(/sitemap:\s*(\S+)/gi)].map((m) => m[1]);
          const path = new URL(baseUrl as string).pathname;
          const disallows = [...txt.matchAll(/disallow:\s*(\S+)/gi)].map((m) => m[1]);
          const blocked = disallows.some((d) => d !== '/' ? path.startsWith(d) : path === '/');
          robotsTxt = { fetched: true, allowed: !blocked, sitemaps };
        }
      } catch {}
    }

    /* ---------- Google PageSpeed (mobile + desktop) ---------- */
    let psiResults: any = {
      failed: true,
      errorMsg: type === 'html' ? 'Lighthouse and Core Web Vitals require a live URL.' : 'No PageSpeed data available.',
      mobile: null,
      desktop: null,
    };

    if (type === 'url') {
      try {
        const apiKey = process.env.GOOGLE_PAGESPEED_API_KEY;
        if (!apiKey) throw new Error('Missing GOOGLE_PAGESPEED_API_KEY in backend.');
        const encodedUrl = encodeURIComponent(targetUrl);
        const urlBase = `https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodedUrl}&category=performance&category=accessibility&category=best-practices&category=seo&key=${apiKey}`;

        const [mobileRes, desktopRes] = await Promise.all([
          fetch(`${urlBase}&strategy=mobile`),
          fetch(`${urlBase}&strategy=desktop`),
        ]);
        const mobileData = await mobileRes.json();
        const desktopData = await desktopRes.json();
        // PSI fails strategies independently; only bail if BOTH failed.
        if (mobileData.error && desktopData.error) throw new Error(mobileData.error.message);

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

        const mobileParsed = parseMetrics(mobileData);
        const desktopParsed = parseMetrics(desktopData);
        if (!mobileParsed && !desktopParsed) throw new Error('PageSpeed returned no usable Lighthouse result.');
        psiResults = { failed: false, mobile: mobileParsed, desktop: desktopParsed };
      } catch (err: any) {
        psiResults.errorMsg = `Lighthouse failed: ${err.message}`;
      }
    }

    /* ---------- W3C HTML validation ----------
       POST the source directly. A browser-like-but-incomplete UA trips Cloudflare's
       challenge (403 "Just a moment…") on the GET ?doc= path, so we send a complete
       UA and validate the bytes we already have. */
    let w3cData: any = null;
    const w3cSource = rawSource || html;
    if (w3cSource) {
      try {
        const postRes = await fetch('https://validator.w3.org/nu/?out=json', {
          method: 'POST',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Content-Type': 'text/html; charset=utf-8',
            Accept: 'application/json',
          },
          body: w3cSource,
          signal: AbortSignal.timeout(12000),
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

    /* ---------- Response ---------- */
    return NextResponse.json({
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
      },
      redirectChain,
      indexability,
      robotsTxt,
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
      psiResults,
      w3cData,
      // legacy aliases kept so nothing breaks mid-migration
      title: titleText,
      description: descText,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to analyze data.' }, { status: 500 });
  }
}
