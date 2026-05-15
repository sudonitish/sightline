import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import puppeteer from 'puppeteer';

export async function POST(req: Request) {
  try {
    const { type, url, htmlContent } = await req.json();

    let targetUrl = 'Raw HTML Output';
    let html = '';
    let screenshots = { desktop: '', tablet: '', mobile: '' };
    let responseHeaders: Record<string, string> = {};

    // Determine how to get the HTML
    if (type === 'html') {
      if (!htmlContent) return NextResponse.json({ error: "HTML content is required" }, { status: 400 });
      html = htmlContent;
    } else {
      if (!url) return NextResponse.json({ error: "URL is required" }, { status: 400 });
      targetUrl = url.trim();
      if (!/^https?:\/\//i.test(targetUrl)) {
        if (targetUrl.startsWith('localhost') || targetUrl.startsWith('127.0.0.1')) {
          targetUrl = 'http://' + targetUrl;
        } else {
          targetUrl = 'https://' + targetUrl;
        }
      }

      let browser: any;
      try {
        browser = await puppeteer.launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
        });
        const page = await browser.newPage();
        
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
        
        page.on('response', response => {
          const reqUrl = response.url();
          if (reqUrl === targetUrl || reqUrl === targetUrl + '/') {
            responseHeaders = response.headers();
          }
        });

        const response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
        if (response && (!response.ok() || response.status() === 403 || response.status() === 503)) {
          await new Promise(resolve => setTimeout(resolve, 5000));
        }

        const takeShot = async (ua: string, width: number, height: number, isMobile: boolean) => {
          const p = await browser.newPage();
          await p.setUserAgent(ua);
          await p.setViewport({ width, height, isMobile, hasTouch: isMobile });
          await p.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
          const shot = await p.screenshot({ type: 'jpeg', quality: 50 });
          await p.close();
          return 'data:image/jpeg;base64,' + shot.toString('base64');
        };

        try {
          await page.setViewport({ width: 1920, height: 1080 });
          const [deskShot, tabShot, mobShot] = await Promise.all([
            page.screenshot({ type: 'jpeg', quality: 50 }).then((s: any) => 'data:image/jpeg;base64,' + s.toString('base64')),
            takeShot('Mozilla/5.0 (iPad; CPU OS 13_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.4 Mobile/15E148 Safari/604.1', 768, 1024, true),
            takeShot('Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1', 375, 812, true)
          ]);
          screenshots.desktop = deskShot;
          screenshots.tablet = tabShot;
          screenshots.mobile = mobShot;
        } catch(e) {
          console.error("Screenshot error:", e);
        }

        html = await page.content();
      } catch (e: any) {
        console.error("Puppeteer Error:", e);
        return NextResponse.json({ error: `Headless browser failed: ${e.message}` }, { status: 500 });
      } finally {
        if (browser) await browser.close();
      }
    }

    const $ = cheerio.load(html);

    // 1. EXTENSIVE METADATA & FULL SOCIAL GRAPH
    const title = $('title').text() || $('meta[property="og:title"]').attr('content') || '';
    const description = $('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || '';
    
    const fullMeta: Record<string, string> = {};
    $('meta').each((_, el) => {
      const name = $(el).attr('name') || $(el).attr('property') || $(el).attr('itemprop');
      const content = $(el).attr('content');
      if (name && content) fullMeta[name] = content;
    });

    const seoData = {
      canonical: $('link[rel="canonical"]').attr('href') || null,
      robots: $('meta[name="robots"]').attr('content') || null,
      viewport: $('meta[name="viewport"]').attr('content') || null,
      language: $('html').attr('lang') || null,
      charset: $('meta[charset]').attr('charset') || null,
    };

    const social = {
      ogTitle: fullMeta['og:title'] || title,
      ogDescription: fullMeta['og:description'] || description,
      ogImage: fullMeta['og:image'] || '',
      twitterCard: fullMeta['twitter:card'] || 'summary_large_image',
      twitterTitle: fullMeta['twitter:title'] || title,
      twitterDescription: fullMeta['twitter:description'] || description,
      twitterImage: fullMeta['twitter:image'] || '',
    };

    // 2. PARSE JSON-LD SCHEMAS
    const jsonLdObjects: any[] = [];
    const jsonLdScripts: { raw: string, parsed: any[] }[] = [];
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const raw = $(el).html()?.trim() || '';
        const parsedData = JSON.parse(raw || '{}');
        const parsed = Array.isArray(parsedData) ? parsedData : [parsedData];
        if (parsed.length > 0 && Object.keys(parsed[0]).length > 0) {
          jsonLdScripts.push({ raw, parsed });
          jsonLdObjects.push(...parsed);
        }
      } catch(e) {}
    });

    // 3. MULTI-DEVICE GOOGLE PAGESPEED API
    let psiResults: any = {
      failed: true,
      errorMsg: 'No PageSpeed data available for Raw HTML.',
      mobile: { performance: {score:0, audits:[]}, accessibility: {score:0, audits:[]}, bestPractices: {score:0, audits:[]}, seo: {score:0, audits:[]}, vitals: {} },
      desktop: { performance: {score:0, audits:[]}, accessibility: {score:0, audits:[]}, bestPractices: {score:0, audits:[]}, seo: {score:0, audits:[]}, vitals: {} }
    };

    if (type === 'url') {
      try {
        const apiKey = process.env.GOOGLE_PAGESPEED_API_KEY;
        if (!apiKey) throw new Error("Missing GOOGLE_PAGESPEED_API_KEY in backend.");

        const encodedUrl = encodeURIComponent(targetUrl);
        const urlBase = `https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodedUrl}&category=performance&category=accessibility&category=best-practices&category=seo&key=${apiKey}`;
        
        const [mobileRes, desktopRes] = await Promise.all([
          fetch(`${urlBase}&strategy=mobile`),
          fetch(`${urlBase}&strategy=desktop`)
        ]);
        
        const mobileData = await mobileRes.json();
        const desktopData = await desktopRes.json();

        if (mobileData.error) throw new Error(mobileData.error.message);

        const getAudits = (data: any, catName: string) => {
          const refs = data.lighthouseResult.categories[catName]?.auditRefs || [];
          return Object.values(data.lighthouseResult.audits)
            .filter((a: any) => refs.some((ref: any) => ref.id === a.id))
            .map((a: any) => ({
              id: a.id, title: a.title, description: a.description,
              score: a.score, displayValue: a.displayValue,
              details: a.details || null
            }));
        };

        const parseMetrics = (data: any) => ({
          performance: { score: Math.round(data.lighthouseResult.categories.performance.score * 100), audits: getAudits(data, 'performance') },
          accessibility: { score: Math.round(data.lighthouseResult.categories.accessibility.score * 100), audits: getAudits(data, 'accessibility') },
          bestPractices: { score: Math.round(data.lighthouseResult.categories['best-practices'].score * 100), audits: getAudits(data, 'best-practices') },
          seo: { score: Math.round(data.lighthouseResult.categories.seo.score * 100), audits: getAudits(data, 'seo') },
          vitals: {
            lcp: data.lighthouseResult.audits['largest-contentful-paint']?.displayValue || 'N/A',
            cls: data.lighthouseResult.audits['cumulative-layout-shift']?.displayValue || 'N/A',
            inp: data.lighthouseResult.audits['interactive']?.displayValue || 'N/A',
            fcp: data.lighthouseResult.audits['first-contentful-paint']?.displayValue || 'N/A',
            tbt: data.lighthouseResult.audits['total-blocking-time']?.displayValue || 'N/A',
            speedIndex: data.lighthouseResult.audits['speed-index']?.displayValue || 'N/A'
          },
          filmstrip: data.lighthouseResult.audits['screenshot-thumbnails']?.details?.items || [],
          crux: data.loadingExperience?.metrics || null
        });

        psiResults = {
          failed: false,
          mobile: parseMetrics(mobileData),
          desktop: parseMetrics(desktopData)
        };
      } catch (err: any) {
        psiResults.errorMsg = `Lighthouse failed: ${err.message}`;
      }
    }

    // 4. RAW HTML PINPOINTING
    const extractOuterHTML = (el: any) => $.html(el).replace(/\s+/g, ' ').trim();
    
    let rawHtmlAnalysis = {
      h1s: $('h1').map((_, el) => extractOuterHTML(el)).get(),
      h2s: $('h2').length,
      h3s: $('h3').length,
      imagesMissingAlt: $('img:not([alt]), img[alt=""]').map((_, el) => extractOuterHTML(el)).get(),
      emptyLinks: $('a[href=""], a:not([href]), a[href="#"]').map((_, el) => extractOuterHTML(el)).get(),
      externalLinks: $('a[href^="http"]').length,
      internalLinks: $('a[href^="/"]').length,
      hasMain: $('main').length > 0,
      hasNav: $('nav').length > 0,
      hasFooter: $('footer').length > 0,
      hasHeader: $('header').length > 0,
      hasArticle: $('article').length > 0,
    };

    // 5. ADVANCED TECHNICAL COMPLIANCE
    const csp = responseHeaders['content-security-policy'] || responseHeaders['Content-Security-Policy'];
    const hsts = responseHeaders['strict-transport-security'] || responseHeaders['Strict-Transport-Security'];
    const server = responseHeaders['server'] || responseHeaders['Server'];
    const xFrame = responseHeaders['x-frame-options'] || responseHeaders['X-Frame-Options'];

    let technical = {
      headers: {
        'Content-Security-Policy': csp || (type === 'html' ? 'N/A (Raw HTML)' : 'Missing (Vulnerable to XSS)'),
        'Strict-Transport-Security': hsts || (type === 'html' ? 'N/A (Raw HTML)' : 'Missing (Not forcing HTTPS)'),
        'Server': server || 'Hidden/Unknown',
        'X-Frame-Options': xFrame || (type === 'html' ? 'N/A (Raw HTML)' : 'Missing (Vulnerable to Clickjacking)'),
      }
    };

    // 6. CRAWLER / LLM DENSITY
    const textLength = $('body').text().replace(/\s+/g, ' ').trim().length;
    const htmlLength = html.length;
    const densityRatio = htmlLength > 0 ? (textLength / htmlLength) * 100 : 0;

    let crawler = {
      textLength,
      htmlLength,
      densityRatio: densityRatio.toFixed(2) + '%',
      score: Math.min(100, Math.floor(densityRatio * 10)),
    };

    // 7. W3C HTML VALIDATION
    let w3cData = null;
    try {
      if (type === 'url' && !targetUrl.includes('localhost') && !targetUrl.includes('127.0.0.1')) {
        const urlRes = await fetch(`https://validator.w3.org/nu/?doc=${encodeURIComponent(targetUrl)}&out=json`, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0' },
          signal: AbortSignal.timeout(10000)
        }).catch(() => null);
        
        if (urlRes && urlRes.ok) {
          w3cData = await urlRes.json().catch(() => null);
        }
      }
      
      // Fallback to POST raw HTML
      if (!w3cData && html) {
        const postRes = await fetch(`https://validator.w3.org/nu/?out=json`, {
          method: 'POST',
          headers: { 
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
            'Content-Type': 'text/html; charset=utf-8'
          },
          body: html,
          signal: AbortSignal.timeout(15000)
        }).catch(() => null);
        
        if (postRes && postRes.ok) {
          w3cData = await postRes.json().catch(() => null);
        }
      }
    } catch (e) {
      console.error('W3C validation failed:', e);
    }

    return NextResponse.json({
      targetUrl, screenshots, title, description, seoData, fullMeta, social, jsonLdObjects, jsonLdScripts, psiResults, rawHtmlAnalysis, technical, crawler, w3cData
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to analyze data." }, { status: 500 });
  }
}
