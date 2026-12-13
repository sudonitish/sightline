const fs=require("fs");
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
const [,, onpage, lm, ld, out] = process.argv;
const d = JSON.parse(fs.readFileSync(onpage, "utf8"));
const m = parseMetrics({ lighthouseResult: JSON.parse(fs.readFileSync(lm, "utf8")) });
const dk = parseMetrics({ lighthouseResult: JSON.parse(fs.readFileSync(ld, "utf8")) });
d.psiResults = { failed: false, pending: false, mobile: m, desktop: dk };
d.robotsTxt = { fetched: true, allowed: true, sitemaps: ["http://brightcrumb.example/sitemap.xml"] };
let s = JSON.stringify(d)
  .replaceAll("http://localhost:3123/demo/index.html", "http://brightcrumb.example/")
  .replaceAll("http://localhost:3123/demo/", "http://brightcrumb.example/")
  .replaceAll("http://localhost:3123", "http://brightcrumb.example")
  .replaceAll("localhost:3123", "brightcrumb.example")
  .replaceAll("\"entity\":\"localhost\"", "\"entity\":\"brightcrumb.example\"");
const o = JSON.parse(s);
o.meta.host = "brightcrumb.example";
s = JSON.stringify(o);
fs.writeFileSync(out, s);
console.log("bytes", s.length, "localhost left:", (s.match(/localhost/g) || []).length,
  "scores m:", m.performance.score, m.accessibility.score, m.bestPractices.score, m.seo.score,
  "d:", dk.performance.score, "xray findings:", m.xray?.findings?.length);
