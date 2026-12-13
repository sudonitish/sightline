"use client";

import React from "react";
import { Icon, Brand } from "@/lib/icons";
import { ScoreRing, Bars, ratingOf, ratingColor } from "@/components/charts";
import { MetricCard, SectionHead, EmptyState } from "@/components/ui";
import { fmtBytes, QUESTIONS, tidyError, type QuestionKey } from "@/lib/scoring";
import { useReport } from "@/components/report/context";
import { FixList } from "@/components/report/FixCard";
import { SeverityList, PhoneMockup, Pending, QuestionHead } from "@/components/report/shared";
import { SchemaValidator, RenderW3C, Treemap, FIELD_METRICS, FieldMetric, LabMetric, LengthMeter, MetaTable } from "@/components/report/widgets";

/* ------------------------------------------------------------------ */
/*  Shared frame for a question section                                */
/* ------------------------------------------------------------------ */

function SectionFrame({ k, answer, children }: { k: QuestionKey; answer: React.ReactNode; children: React.ReactNode }) {
  const { q, fixes, done, toggleDone, psiPending } = useReport();
  const meta = QUESTIONS.find((x) => x.key === k)!;
  const idx = QUESTIONS.findIndex((x) => x.key === k) + 1;
  const score = q[k];
  const mine = fixes.filter((f) => f.section === k);
  return (
    <div className="flex flex-col gap-7">
      <QuestionHead
        eyebrow={`0${idx} · ${meta.short}`}
        title={meta.label}
        answer={answer}
        score={score != null ? <ScoreRing value={score} size={96} stroke={8} /> : psiPending ? <Pending label="Lighthouse running…" /> : null}
      />
      <section>
        <SectionHead icon={Icon.Sparkles} sub={mine.length ? "Ranked by impact. Each one has the exact change to make." : undefined}>
          {mine.length ? `${mine.length} fix${mine.length > 1 ? "es" : ""} for this area` : "Fixes"}
        </SectionHead>
        <FixList fixes={mine} done={done} onToggle={toggleDone} limit={6} empty={psiPending ? "No on-page problems. Lighthouse findings are still coming in." : "Nothing to fix here."} />
      </section>
      <div className="evidence-label"><span>Evidence</span></div>
      {children}
    </div>
  );
}

function LighthousePending({ what }: { what: string }) {
  return (
    <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
      <Pending label={`Lighthouse is still running. ${what} will appear here.`} />
    </div>
  );
}

/* ================================================================== */
/*  01 · Can Google find it?                                           */
/* ================================================================== */

export function FindSection() {
  const { data, v, psiPending } = useReport();
  const seo = data.seo || ({} as any);
  const heads = seo.headings || { tree: [], counts: [] };

  const answer = !data.indexability?.indexable
    ? "No. A noindex directive keeps this page out of Google."
    : data.robotsTxt?.allowed === false
      ? "Not reliably. robots.txt blocks Googlebot from this path."
      : data.meta?.statusCode >= 400
        ? `No. The server answers with HTTP ${data.meta.statusCode}.`
        : data.rendered?.jsDependent
          ? "Yes, but the main content only appears after JavaScript runs, which delays indexing."
          : "Yes. Google can crawl and index this page.";

  return (
    <SectionFrame k="find" answer={answer}>
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.Eye}>Indexability</SectionHead>
          <div className={`p-3.5 rounded-[var(--r-md)] font-medium text-[13.5px] flex items-center gap-2.5 ${data.indexability?.indexable ? "bg-t-emerald text-c-emerald" : "banner fail"}`}>
            {data.indexability?.indexable ? <Icon.CheckCircle /> : <Icon.XCircle />} {data.indexability?.reason}
          </div>
          <ul className="data-list mt-2">
            <li><span>robots meta</span><span>{seo.robots?.raw || "none"}</span></li>
            <li><span>X-Robots-Tag</span><span>{seo.robots?.xRobotsTag || "none"}</span></li>
            <li><span>robots.txt</span><span>{data.robotsTxt?.fetched ? (data.robotsTxt.allowed ? "Allows this URL" : "Blocks this URL") : "Not fetched"}</span></li>
            <li><span>Sitemaps in robots.txt</span><span>{data.robotsTxt?.sitemaps?.length || 0}</span></li>
          </ul>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.ArrowRight}>Redirect chain</SectionHead>
          {data.redirectChain?.length > 0 ? data.redirectChain.map((h: any, i: number) => (
            <div key={i} className="hop flex items-center gap-3 py-2.5 border-b border-hairline"><span className={`status s${String(h.status || 0).charAt(0)}`}>{h.status || "—"}</span><span className="url">{h.url}</span></div>
          )) : <div className="text-mute">No redirects — served directly.</div>}
        </div>
      </div>

      <div>
        <SectionHead icon={Icon.Anchor}>Canonical, indexing & internationalization</SectionHead>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Anchor /> Canonical</span><span className="dv">{seo.canonical?.href ? (seo.canonical.isSelf ? "Self-referencing" : seo.canonical.resolved) : "Missing"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Languages /> Language</span><span className="dv">{seo.lang || "Not set"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Code /> Charset</span><span className="dv">{seo.charset || "Not set"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Smartphone /> Viewport</span><span className="dv text-[11px]">{seo.viewport || "Not set"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.FileText /> Doctype</span><span className="dv">{seo.doctype ? "HTML5" : "Missing/legacy"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Image /> Theme color</span><span className="dv">{seo.themeColor || "Not set"}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.Globe /> hreflang</span><span className="dv">{seo.hreflang?.entries?.length || 0} alts{seo.hreflang?.hasXDefault ? " · x-default" : ""}</span></div>
          <div className="detail-row flex justify-between items-center gap-3.5 p-3 border border-line rounded-[var(--r-lg)] bg-card text-[13px]"><span className="dk"><Icon.FileText /> Web manifest</span><span className="dv">{seo.manifest ? "Linked" : "None"}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.Hash}>Heading outline</SectionHead>
          {(heads.missingH1 || heads.multipleH1 || heads.skipped?.length > 0 || heads.emptyHeadings > 0) && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {heads.missingH1 && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-rose text-c-rose">No H1</span>}
              {heads.multipleH1 && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-amber text-c-amber">Multiple H1</span>}
              {heads.skipped?.length > 0 && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-amber text-c-amber">{heads.skipped.length} skipped level{heads.skipped.length > 1 ? "s" : ""}</span>}
              {heads.emptyHeadings > 0 && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-amber text-c-amber">{heads.emptyHeadings} empty</span>}
            </div>
          )}
          <div className="flex flex-col max-h-[360px] overflow-y-auto">
            {heads.tree?.length ? heads.tree.slice(0, 80).map((h: any, i: number) => (
              <div key={i} className="flex items-baseline gap-3 py-1.5 border-b border-hairline text-[13px] text-ink2" style={{ paddingLeft: (h.level - 1) * 16 }}><span className="outline-tag">H{h.level}</span><span className="overflow-hidden text-ellipsis">{h.text}</span></div>
            )) : <div className="text-mute">No headings found.</div>}
          </div>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.BarChart}>Heading distribution</SectionHead>
          <Bars data={(heads.counts || []).map((c: any) => ({ label: `H${c.level}`, value: c.count }))} />
          <SectionHead icon={Icon.FileText} mb="my-[22px]">Content</SectionHead>
          <ul className="data-list">
            <li><span>Word count</span><span style={{ color: data.seo?.content?.thinContent ? "var(--c-amber)" : "var(--ink)" }}>{data.seo?.content?.wordCount?.toLocaleString() || 0}{data.seo?.content?.thinContent && " (thin)"}</span></li>
            <li><span>Flesch reading ease</span><span>{data.seo?.content?.fleschReadingEase ?? "—"}</span></li>
            <li><span>Avg words / sentence</span><span>{data.seo?.content?.avgWordsPerSentence || 0}</span></li>
            <li><span>Text / HTML ratio</span><span>{data.seo?.content?.densityRatio || 0}%</span></li>
            {data.rendered?.jsDependent && <li><span>Rendering</span><span className="text-c-amber">JS-dependent content</span></li>}
          </ul>
        </div>
      </div>

      <div>
        <SectionHead icon={Icon.FileText}>W3C HTML validation</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5"><RenderW3C w3cData={data.w3cData} /></div>
      </div>

      <div>
        <SectionHead icon={Icon.Link} sub={`${data.links?.total || 0} links · ${data.links?.internal || 0} internal · ${data.links?.external || 0} external · ${data.links?.nofollow || 0} nofollow · ${data.links?.empty || 0} empty · ${data.links?.nonDescriptive || 0} non-descriptive`}>Link inventory</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] overflow-hidden">
          <div className="max-h-[380px] overflow-y-auto no-scrollbar">
            <table className="tbl">
              <thead><tr><th style={{ width: 90 }}>Type</th><th>Anchor</th><th>Target</th></tr></thead>
              <tbody>
                {(data.links?.items || []).slice(0, 100).map((l: any, i: number) => (
                  <tr key={i}>
                    <td><span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono" style={{ background: l.type === "internal" ? "var(--t-indigo)" : l.type === "external" ? "var(--t-violet)" : "var(--bg-2)", color: l.type === "internal" ? "var(--c-indigo)" : l.type === "external" ? "var(--c-violet)" : "var(--mute)" }}>{l.type}</span></td>
                    <td className="max-w-[280px] overflow-hidden text-ellipsis" style={{ color: l.nonDescriptive ? "var(--c-amber)" : "var(--ink-2)" }}>{l.anchorText || <em className="text-c-rose">empty</em>}{l.rel?.includes("nofollow") && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[9px] font-semibold font-mono bg-bg2 text-ink2 ml-1.5">nofollow</span>}</td>
                    <td className="max-w-[280px]">{l.resolved ? <a href={l.resolved} target="_blank" rel="noreferrer" className="text-accent break-all text-[12px]">{l.href}</a> : <span className="font-mono text-[12px]">{l.href}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {v ? (
        <div>
          <SectionHead icon={Icon.Globe}>Lighthouse SEO audits</SectionHead>
          <SeverityList audits={v.seo.audits} />
        </div>
      ) : psiPending ? <LighthousePending what="SEO audits" /> : null}
    </SectionFrame>
  );
}

/* ================================================================== */
/*  02 · Will people click?                                            */
/* ================================================================== */

export function ClickSection() {
  const { data, host, favicon } = useReport();
  const seo = data.seo || ({} as any);
  const t = seo.title || {};
  const d = seo.description || {};
  const s = data.social || ({} as any);

  const parts: string[] = [];
  if (!t.charCount) parts.push("there is no title");
  else if (t.charCount > 60) parts.push("the title gets truncated");
  if (!d.charCount) parts.push("there is no meta description");
  if (!s.ogImage) parts.push("shared links have no image");
  const answer = parts.length
    ? `Less likely than it could be: ${parts.join(", ")}.`
    : "Likely. The snippet fits, and shared links render a full card.";

  return (
    <SectionFrame k="click" answer={answer}>
      <div>
        <SectionHead icon={Icon.Search}>Google result preview</SectionHead>
        <div className="serp-card border border-line rounded-[var(--r-lg)] p-5 max-w-[640px]">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="g-m-icon" style={{ width: 26, height: 26 }}><img src={favicon} alt="" style={{ width: "100%", height: "100%" }} /></div>
            <div><div className="text-[13px] text-ink font-medium">{host}</div><div className="text-[12px] text-mute">{data.meta?.finalUrl}</div></div>
          </div>
          <div className="text-[20px] leading-[1.3] mb-1" style={{ color: "#1a0dab" }}>{t.text || "Missing title tag"}</div>
          <div className="text-[14px] text-ink2 leading-[1.5]">{d.text || "No meta description — Google will synthesise a snippet from page text."}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.Type} trailing={<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap" style={{ color: t.charCount > 60 || t.charCount === 0 ? "var(--c-rose)" : "var(--c-emerald)" }}>{t.charCount} chars · {t.pixelWidth}px</span>}>Title tag</SectionHead>
          <div className="my-3 text-[14px] text-ink">{t.text || <span className="text-c-rose">Missing</span>}</div>
          <LengthMeter count={t.charCount || 0} ideal={60} max={70} />
          <div className="text-[12px] text-mute mt-2">Aim for under 60 characters / ~580px so Google won’t truncate.</div>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.AlignLeft} trailing={<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap" style={{ color: d.charCount > 160 || d.charCount < 50 ? "var(--c-amber)" : "var(--c-emerald)" }}>{d.charCount} chars · {d.pixelWidth}px</span>}>Meta description</SectionHead>
          <div className="my-3 text-[14px] text-ink">{d.text || <span className="text-c-rose">Missing</span>}</div>
          <LengthMeter count={d.charCount || 0} ideal={160} max={180} />
          <div className="text-[12px] text-mute mt-2">Aim for 50–160 characters to fill the snippet without truncation.</div>
        </div>
      </div>

      <div>
        <SectionHead icon={Icon.Share} mb="mb-[18px]">Share previews</SectionHead>
        <div className="flex flex-wrap gap-7 justify-center">
          {/* Facebook */}
          <PhoneMockup title="Facebook">
            <div style={{ background: "#fff", marginTop: 20, fontFamily: "system-ui, sans-serif" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 16px" }}><div style={{ width: 36, height: 36, borderRadius: "50%", background: "#e4e6eb" }} /><div><div style={{ fontSize: 14, fontWeight: 600, color: "#050505" }}>John Doe</div><div style={{ fontSize: 12, color: "#65676b" }}>2 hrs ·</div></div></div>
              <div style={{ padding: "0 16px 8px", fontSize: 14, color: "#050505" }}>Check out this website!</div>
              <div style={{ borderTop: "1px solid #ced0d4", borderBottom: "1px solid #ced0d4", background: "#f0f2f5" }}>
                {s.ogImage ? <img src={s.ogImage} alt="" style={{ width: "100%", height: 150, objectFit: "cover" }} /> : <div style={{ width: "100%", height: 150, background: "#e4e6eb", display: "flex", alignItems: "center", justifyContent: "center", color: "#a0a0a0", fontSize: 12 }}>No og:image</div>}
                <div style={{ padding: "10px 12px" }}><div style={{ fontSize: 12, color: "#65676b", textTransform: "uppercase", letterSpacing: "0.5px" }}>{host}</div><div style={{ fontSize: 15, fontWeight: 600, color: "#050505", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.ogTitle || "Missing title"}</div><div style={{ fontSize: 14, color: "#65676b", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.ogDescription || "Missing description"}</div></div>
              </div>
            </div>
          </PhoneMockup>

          {/* Twitter / X */}
          <PhoneMockup title="X (Twitter)">
            <div style={{ marginTop: 20, fontFamily: "system-ui, sans-serif" }}>
              <div style={{ display: "flex", gap: 10, padding: "8px 4px" }}>
                <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#e1e8ed", flexShrink: 0, overflow: "hidden" }}>
                  <img src={favicon} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0")} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14 }}><b style={{ color: "#0f1419" }}>{host}</b> <span style={{ color: "#536471" }}>@{s.twitterSite?.replace("@", "") || host.split(".")[0]} · 1h</span></div>
                  <div style={{ fontSize: 14, color: "#0f1419", margin: "2px 0 10px" }}>Worth a read 👇</div>
                  <div style={{ border: "1px solid #cfd9de", borderRadius: 16, overflow: "hidden" }}>
                    {s.twitterImage || s.ogImage ? <img src={s.twitterImage || s.ogImage} alt="" style={{ width: "100%", height: s.twitterCard === "summary" ? 100 : 140, objectFit: "cover" }} /> : <div style={{ height: 140, background: "#e1e8ed", display: "flex", alignItems: "center", justifyContent: "center", color: "#8899a6", fontSize: 12 }}>No card image</div>}
                    <div style={{ padding: "10px 12px" }}><div style={{ fontSize: 11, color: "#536471" }}>{host}</div><div style={{ fontSize: 14, fontWeight: 700, color: "#0f1419", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.twitterTitle || "Missing title"}</div><div style={{ fontSize: 13, color: "#536471", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.twitterDescription || "Missing description"}</div></div>
                  </div>
                  <div style={{ fontSize: 11, color: "#536471", marginTop: 8 }}>Card: {s.twitterCard || "not set (defaults to summary)"}</div>
                </div>
              </div>
            </div>
          </PhoneMockup>

          {/* iMessage */}
          <PhoneMockup title="iMessage">
            <div className="flex flex-col mt-[60px]">
              <div style={{ alignSelf: "center", fontSize: 11, color: "#6e6e73", marginBottom: 16, fontWeight: 500 }}>Today 9:41 AM</div>
              <div style={{ alignSelf: "flex-end", maxWidth: "85%", background: "#007aff", borderRadius: 18, borderBottomRightRadius: 4, padding: 6 }}>
                <div style={{ background: "#f2f2f7", borderRadius: 14, overflow: "hidden" }}>
                  {s.ogImage ? <img src={s.ogImage} alt="" style={{ width: "100%", height: 120, objectFit: "cover" }} /> : <div style={{ width: "100%", height: 120, background: "#e5e5ea" }} />}
                  <div style={{ padding: "8px 12px" }}><div style={{ fontSize: 13, fontWeight: 600, color: "#000", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.ogTitle || "Missing title"}</div><div style={{ fontSize: 11, color: "#8e8e93", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.ogDescription || "Missing description"}</div></div>
                  <div style={{ padding: "6px 12px", background: "#e5e5ea", fontSize: 10, color: "#8e8e93" }}>{host}</div>
                </div>
              </div>
            </div>
          </PhoneMockup>
        </div>
      </div>

      {/* Open Graph / Twitter tag tables */}
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Brand.Facebook}>Open Graph tags</SectionHead>
          <ul className="data-list">
            <li><span>og:title</span><span>{s.ogTitle ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:description</span><span>{s.ogDescription ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:image</span><span>{s.ogImage ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:type</span><span>{s.ogType || "—"}</span></li>
            <li><span>og:site_name</span><span>{s.ogSiteName || "—"}</span></li>
          </ul>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Brand.Twitter}>Twitter Card tags</SectionHead>
          <ul className="data-list">
            <li><span>twitter:card</span><span>{s.twitterCard || <span className="text-c-amber">Not set</span>}</span></li>
            <li><span>twitter:title</span><span>{s.twitterTitle ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>twitter:description</span><span>{s.twitterDescription ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>twitter:image</span><span>{s.twitterImage ? "Set" : "Falls back to og:image"}</span></li>
            <li><span>twitter:site</span><span>{s.twitterSite || "—"}</span></li>
          </ul>
        </div>
      </div>

      {/* Structured data */}
      <div>
        <SectionHead icon={Icon.Code} mb="mb-1">Structured data</SectionHead>
        <div className="text-[13px] text-mute font-medium mb-3.5">
          {data.schema?.jsonLdScripts?.length || 0} JSON-LD block{(data.schema?.jsonLdScripts?.length || 0) !== 1 ? "s" : ""}
          {data.schema?.hasMicrodata && " · Microdata present"}
          {data.schema?.hasRdfa && " · RDFa present"}
        </div>
        {data.schema?.jsonLdScripts?.length > 0 ? (
          data.schema.jsonLdScripts.map((s2: any, i: number) => <SchemaValidator key={i} script={s2} />)
        ) : (
          <EmptyState icon={Icon.Code} title="No JSON-LD structured data" sub="Add schema.org markup to unlock rich results in search." />
        )}
      </div>

      <div>
        <SectionHead icon={Icon.List}>All meta tags</SectionHead>
        <MetaTable meta={data.fullMeta || {}} />
      </div>
    </SectionFrame>
  );
}

/* ================================================================== */
/*  03 · Is it fast?                                                   */
/* ================================================================== */

export function FastSection() {
  const { data, v, device: psiDevice, psiPending } = useReport();
  const audits = v?.performance?.audits || [];
  const find = (id: string) => audits.find((a: any) => a.id === id);
  const domSize = find("dom-size");
  const tbw = find("total-byte-weight");
  const resSummary = find("resource-summary");
  const totalRow = resSummary?.details?.items?.find((i: any) => i.resourceType === "total");
  const totalRequests = totalRow?.requestCount ?? null;
  const totalTransfer = totalRow?.transferSize ?? tbw?.details?.overallSavingsBytes ?? null;
  const largest = (tbw?.details?.items || []).slice(0, 15);

  const answer = !v
    ? psiPending
      ? "Measuring now. Lighthouse is loading the page on a throttled phone and a desktop."
      : tidyError(data.psiResults?.errorMsg, "Speed needs a live URL.")
    : v.cruxOverall === "FAST"
      ? "Yes. Real visitors get a fast experience."
      : v.cruxOverall === "AVERAGE"
        ? "Mostly. Real visitors see an average experience. Some Core Web Vitals need work."
        : v.cruxOverall === "SLOW"
          ? "No. Real visitors are getting a slow page."
          : (v.performance.score ?? 0) >= 90
            ? "Yes in the lab. There isn't enough traffic yet for real-user data."
            : "Not yet in the lab, and there isn't enough traffic for real-user data.";

  return (
    <SectionFrame k="fast" answer={answer}>
      {v ? (
        <div className="flex flex-col gap-7">
                <div className="bg-card border border-line rounded-[var(--r-lg)] grid grid-cols-[auto_1fr] gap-7 items-center p-6">
                  <div className="flex flex-col items-center gap-2">
                    <ScoreRing value={v.performance.score} size={132} stroke={10} />
                    <div className="score-tile-label">Performance</div>
                  </div>
                  <div className="stat-strip">
                    <div className="cell">
                      <div className="lbl"><Icon.Activity /> Field assessment</div>
                      <div className="v" style={{ color: v.cruxOverall === "FAST" ? "var(--c-emerald)" : v.cruxOverall === "AVERAGE" ? "var(--c-amber)" : v.cruxOverall ? "var(--c-rose)" : "var(--mute)" }}>{v.cruxOverall ? (v.cruxOverall === "FAST" ? "Passing" : v.cruxOverall === "AVERAGE" ? "Needs work" : "Failing") : "No data"}</div>
                    </div>
                    <div className="cell">
                      <div className="lbl">{psiDevice === "mobile" ? <Icon.Smartphone /> : <Icon.Monitor />} Strategy</div>
                      <div className="v">{psiDevice === "mobile" ? "Mobile" : "Desktop"}</div>
                    </div>
                    <div className="cell">
                      <div className="lbl"><Icon.Clock /> TTFB</div>
                      <div className="v" style={{ color: ratingColor(ratingOf("TTFB", data.meta?.ttfbMs)) }}>{data.meta?.ttfbMs != null ? `${data.meta.ttfbMs} ms` : "—"}</div>
                    </div>
                    <div className="cell">
                      <div className="lbl"><Icon.Database /> Page weight</div>
                      <div className="v">{data.meta?.pageWeightBytes != null ? fmtBytes(data.meta.pageWeightBytes) : "—"}</div>
                    </div>
                  </div>
                </div>

                {v.crux ? (
                  <div>
                    <SectionHead icon={Icon.Activity} sub="28-day field data from the Chrome User Experience Report — what real visitors actually felt.">Real-user experience (field)</SectionHead>
                    <div className="grid grid-cols-4 gap-[18px] max-lg:grid-cols-2">
                      {FIELD_METRICS.map((f) => <FieldMetric key={f.key} metric={v.crux[f.key]} title={f.title} mkey={f.m} />)}
                    </div>
                  </div>
                ) : (
                  <EmptyState icon={Icon.Activity} title="No field data available" sub="This URL has too little real-user traffic for the Chrome UX Report. Lab data below still applies." />
                )}

                <div>
                  <SectionHead icon={Icon.Cpu} sub={`Controlled synthetic measurement on a ${psiDevice} profile.`}>Lab diagnostics (Lighthouse)</SectionHead>
                  <div className="grid grid-cols-3 gap-[18px] max-md:grid-cols-1">
                    <LabMetric title="Largest Contentful Paint" mkey="LCP" value={v.vitals.lcp} display={v.vitals.lcpDisplay} />
                    <LabMetric title="Cumulative Layout Shift" mkey="CLS" value={v.vitals.cls} display={v.vitals.clsDisplay} />
                    <LabMetric title="First Contentful Paint" mkey="FCP" value={v.vitals.fcp} display={v.vitals.fcpDisplay} />
                    <LabMetric title="Total Blocking Time" mkey="TBT" value={v.vitals.tbt} display={v.vitals.tbtDisplay} />
                    <LabMetric title="Time to Interactive" mkey="TTI" value={v.vitals.tti} display={v.vitals.ttiDisplay} />
                    <LabMetric title="Speed Index" mkey="SI" value={v.vitals.speedIndex} display={v.vitals.speedIndexDisplay} />
                  </div>
                </div>

                {v.filmstrip && v.filmstrip.length > 0 && (
                  <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
                    <SectionHead icon={Icon.Camera}>Loading filmstrip</SectionHead>
                    <div className="flex gap-2.5 overflow-x-auto pb-2 no-scrollbar">
                      {v.filmstrip.map((f: any, i: number) => (
                        <div key={i} className="flex-shrink-0 text-center">
                          <img src={f.data} alt={`Frame ${i}`} style={{ height: 120, border: "1px solid var(--line)", borderRadius: 6, background: "#fff" }} />
                          <div className="font-mono text-[11px] text-mute mt-1">{f.timing}ms</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <SectionHead>Opportunities & diagnostics</SectionHead>
                  <SeverityList audits={v.performance.audits} />
                </div>
        </div>
      ) : psiPending ? (
        <LighthousePending what="Core Web Vitals, lab metrics and the loading filmstrip" />
      ) : (
        <EmptyState icon={Icon.Zap} title="Performance data unavailable" sub={tidyError(data.psiResults?.errorMsg, "Lighthouse requires a live URL.")} />
      )}

      <div>
        <SectionHead icon={Icon.Layers} sub="What the browser downloads to show this page.">Page weight</SectionHead>
        <div className="flex flex-col gap-5">
      <div className="grid grid-cols-4 gap-[18px] max-lg:grid-cols-2">
        <MetricCard label="Document size" value={fmtBytes(data.meta?.pageWeightBytes || 0)} />
        <MetricCard label="Total transferred" value={totalTransfer != null ? fmtBytes(totalTransfer) : "—"} />
        <MetricCard label="Requests" value={totalRequests ?? "—"} />
        <MetricCard label="DOM elements" value={domSize?.displayValue || "—"} valueColor={domSize && domSize.score !== null && domSize.score < 0.9 ? "var(--c-amber)" : undefined} />
      </div>

      <div className="grid grid-cols-3 gap-[18px] max-md:grid-cols-1">
        <MetricCard label="DOM text" value={`${(data.seo?.content?.textLength || 0).toLocaleString()} ch`} />
        <MetricCard label="Word count" value={(data.seo?.content?.wordCount || 0).toLocaleString()} />
        <MetricCard label="Text / HTML ratio" value={`${data.seo?.content?.densityRatio || 0}%`} valueColor={(data.seo?.content?.densityRatio || 0) > 10 ? "var(--c-emerald)" : "var(--c-amber)"} />
      </div>

          {v ? <Treemap audits={audits} /> : null}

      {largest.length > 0 && (
        <div>
          <SectionHead icon={Icon.Database}>Largest resources</SectionHead>
          <div className="bg-card border border-line rounded-[var(--r-lg)] overflow-hidden">
            <table className="tbl">
              <thead><tr><th>Resource</th><th style={{ width: 110 }}>Transfer</th></tr></thead>
              <tbody>
                {largest.map((it: any, i: number) => (
                  <tr key={i}>
                    <td className="max-w-[520px]"><a href={it.url} target="_blank" rel="noreferrer" className="text-accent break-all text-[12px]">{it.url}</a></td>
                    <td className="font-mono font-semibold">{fmtBytes(it.totalBytes || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
        </div>
      </div>
    </SectionFrame>
  );
}

/* ================================================================== */
/*  04 · Can everyone use it safely?                                   */
/* ================================================================== */

export function TrustSection() {
  const { data, v, psiPending } = useReport();
  const sec = data.security || ({} as any);
  const vulnAudit = v?.bestPractices?.audits?.find((a: any) => a.id === "js-libraries" || a.id === "no-vulnerable-libraries");
  const lm = data.landmarks || ({} as any);
  const landmarkRows = [
    { k: "main", has: lm.hasMain }, { k: "nav", has: lm.hasNav }, { k: "header", has: lm.hasHeader },
    { k: "footer", has: lm.hasFooter }, { k: "article", has: lm.hasArticle }, { k: "aside", has: lm.hasAside },
  ];
  const contrastAudit = v?.accessibility?.audits?.find((a: any) => a.id === "color-contrast");
  const missingHeaders = sec.available ? Object.values(sec.headers || {}).filter((h: any) => !h.present && !h.info).length : 0;

  const answer = sec.available && !sec.https
    ? "Not safely. The page is served over plain HTTP."
    : [
        sec.available ? (missingHeaders ? `${missingHeaders} of 6 security headers are missing` : "all core security headers are set") : null,
        data.images?.missingAlt ? `${data.images.missingAlt} images have no alt text` : null,
        v?.accessibility?.score != null ? `accessibility scores ${v.accessibility.score}` : null,
      ]
        .filter(Boolean)
        .join(", ")
        .replace(/^./, (c) => c.toUpperCase()) + ".";

  return (
    <SectionFrame k="trust" answer={answer}>
      <div>
        <SectionHead icon={Icon.Shield}>Security</SectionHead>
        {!sec.available ? (
          <EmptyState icon={Icon.Shield} title="Security analysis needs a live URL" sub="Response headers, cookies and mixed-content checks aren't available for pasted HTML." />
        ) : (
          <div className="flex flex-col gap-6">
      <div className="grid grid-cols-4 gap-[18px] max-lg:grid-cols-2">
        <MetricCard label="Transport" value={sec.https ? "HTTPS" : "Insecure"} valueColor={sec.https ? "var(--c-emerald)" : "var(--c-rose)"} className="justify-center" />
        <MetricCard label="Mixed content" value={sec.mixedContent.length || "None"} valueColor={sec.mixedContent.length ? "var(--c-rose)" : "var(--c-emerald)"} className="justify-center" />
        <MetricCard label="Insecure forms" value={sec.insecureForms ? "Yes" : "No"} valueColor={sec.insecureForms ? "var(--c-rose)" : "var(--c-emerald)"} className="justify-center" />
        <MetricCard label="Cookies" value={sec.cookies?.length || 0} className="justify-center" />
      </div>

      <div>
        <SectionHead icon={Icon.Lock} mb="mb-3.5">Security headers</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] overflow-hidden">
          <table className="tbl">
            <thead><tr><th style={{ width: 60 }}>State</th><th style={{ width: 230 }}>Header</th><th>Value / risk</th></tr></thead>
            <tbody>
              {Object.entries(sec.headers).map(([name, h]: [string, any]) => (
                <tr key={name}>
                  <td>{h.present ? <span className="text-c-emerald"><Icon.CheckCircle /></span> : h.info ? <span className="text-mute"><Icon.Info /></span> : <span className="text-c-rose"><Icon.XCircle /></span>}</td>
                  <td className="font-mono text-ink2 font-semibold">{name}</td>
                  <td>{h.present ? <code>{h.value}</code> : <span className="text-mute">{h.risk}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {sec.cookies?.length > 0 && (
        <div>
          <SectionHead icon={Icon.Database}>Cookies</SectionHead>
          <div className="bg-card border border-line rounded-[var(--r-lg)] overflow-hidden">
            <table className="tbl">
              <thead><tr><th>Name</th><th style={{ width: 90 }}>Secure</th><th style={{ width: 90 }}>HttpOnly</th><th style={{ width: 110 }}>SameSite</th></tr></thead>
              <tbody>
                {sec.cookies.map((c: any, i: number) => (
                  <tr key={i}>
                    <td className="font-mono">{c.name}</td>
                    <td>{c.secure ? <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-emerald text-c-emerald">yes</span> : <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-rose text-c-rose">no</span>}</td>
                    <td>{c.httpOnly ? <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-emerald text-c-emerald">yes</span> : <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-rose text-c-rose">no</span>}</td>
                    <td><span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-bg2 text-ink2">{c.sameSite || "none"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sec.mixedContent?.length > 0 && (
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5" style={{ borderColor: "color-mix(in oklab, var(--c-rose) 30%, transparent)" }}>
          <div className="font-semibold text-c-rose mb-2.5 flex gap-2 items-center"><Icon.AlertTriangle /> Mixed content ({sec.mixedContent.length})</div>
          <div className="flex flex-col gap-1.5">{sec.mixedContent.map((u: string, i: number) => <code key={i} className="text-[11.5px] text-ink2 break-all">{u}</code>)}</div>
        </div>
      )}
          </div>
        )}
      </div>

      <div>
        <SectionHead icon={Icon.Users}>Accessibility</SectionHead>
        <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5 flex items-center gap-5">
          {v ? <ScoreRing value={v.accessibility.score} /> : <div className="text-center text-mute"><Icon.Users /></div>}
          <div><SectionHead mb="mb-1.5">Accessibility</SectionHead><div className="text-mute text-[13.5px]">{v ? `${v.accessibility.audits.filter((a: any) => a.score !== null && a.score < 0.9).length} issues found by Lighthouse on a ${"mobile"} profile.` : "Lighthouse a11y scoring requires a live URL."}</div></div>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <SectionHead icon={Icon.Layers}>Semantic landmarks</SectionHead>
          <div className="grid grid-cols-2 gap-2">
            {landmarkRows.map((r) => (
              <div key={r.k} className="flex items-center gap-2 rounded-[8px] bg-bg2" style={{ padding: "8px 10px" }}>
                <span style={{ color: r.has ? "var(--c-emerald)" : "var(--c-rose)" }}>{r.has ? <Icon.CheckCircle /> : <Icon.XCircle />}</span>
                <code className="font-mono text-[12.5px] text-ink2">&lt;{r.k}&gt;</code>
              </div>
            ))}
          </div>
        </div>
      </div>

      {contrastAudit?.details?.items?.length > 0 && (
        <div>
          <SectionHead icon={Icon.Eye}>Colour contrast failures</SectionHead>
          <SeverityList audits={[contrastAudit]} searchable={false} />
        </div>
      )}

      <div className="bg-card border border-line rounded-[var(--r-lg)] p-5 flex justify-between items-center flex-wrap gap-3">
        <SectionHead mb="" sub={`${(data.images?.total || 0) - (data.images?.missingAlt || 0)} of ${data.images?.total || 0} images have alt text.`}>Image alt coverage</SectionHead>
        <span className="inline-flex items-center px-3 py-1.5 rounded-[var(--r-sm)] text-[14px] font-semibold font-mono" style={{ background: data.images?.missingAlt ? "var(--t-rose)" : "var(--t-emerald)", color: data.images?.missingAlt ? "var(--c-rose)" : "var(--c-emerald)" }}>{data.images?.missingAlt || 0} missing</span>
      </div>

      <div>
        <SectionHead icon={Icon.Image} sub={`${data.images?.total || 0} images · ${data.images?.missingAlt || 0} missing alt · ${data.images?.missingDims || 0} missing dimensions (CLS risk)`}>Image audit</SectionHead>
        {data.images?.missingAltExtracts?.length > 0 && (
          <div className="bg-card border border-line rounded-[var(--r-lg)] p-5 mb-3.5" style={{ borderColor: "color-mix(in oklab, var(--c-rose) 30%, transparent)" }}>
            <div className="font-semibold text-c-rose mb-2.5 flex items-center gap-2"><Icon.AlertTriangle /> Images missing alt text</div>
            <div className="flex flex-col gap-2">
              {data.images.missingAltExtracts.map((ex: string, i: number) => <code key={i} className="block bg-bg2 text-ink2 break-all rounded-[8px] text-[11.5px] font-mono" style={{ padding: "8px 10px" }}>{ex}</code>)}
            </div>
          </div>
        )}
        {data.images?.items?.length > 0 && (
          <div className="bg-card border border-line rounded-[var(--r-lg)] overflow-hidden">
            <div className="max-h-[360px] overflow-y-auto no-scrollbar">
              <table className="tbl">
                <thead><tr><th style={{ width: 70 }}>Preview</th><th>Source</th><th>Alt</th><th style={{ width: 90 }}>Dims</th><th style={{ width: 80 }}>Loading</th></tr></thead>
                <tbody>
                  {data.images.items.slice(0, 60).map((im: any, i: number) => (
                    <tr key={i}>
                      <td>{im.src ? <Thumb src={im.src} /> : "—"}</td>
                      <td className="max-w-[260px]"><span className="font-mono text-[11px] break-all text-mute">{(im.src || "").split("/").pop()}</span></td>
                      <td>{im.hasAlt ? (im.isDecorative ? <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-bg2 text-ink2">decorative</span> : <span className="text-ink2">{im.alt}</span>) : <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-rose text-c-rose">missing</span>}</td>
                      <td>{im.missingDims ? <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-amber text-c-amber">no dims</span> : <span className="font-mono text-[11px]">{im.width}×{im.height}</span>}</td>
                      <td><span className="font-mono text-[11px]" style={{ color: im.loading === "lazy" ? "var(--c-emerald)" : "var(--mute)" }}>{im.loading || "eager"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

          {v ? (
            <div>
              <SectionHead icon={Icon.Users}>Lighthouse accessibility audits</SectionHead>
              <SeverityList audits={v.accessibility.audits} />
            </div>
          ) : psiPending ? <LighthousePending what="Accessibility audits" /> : null}
        </div>
      </div>

      {vulnAudit && (
        <div>
          <SectionHead icon={Icon.Bot}>JavaScript libraries</SectionHead>
          <SeverityList audits={[vulnAudit]} searchable={false} />
        </div>
      )}

      {v && (
        <div>
          <SectionHead icon={Icon.CheckCircle}>Best-practices audits</SectionHead>
          <SeverityList audits={v.bestPractices.audits} />
        </div>
      )}
    </SectionFrame>
  );
}

/** Table thumbnail that falls back to an icon when the image cannot load. */
function Thumb({ src }: { src: string }) {
  const [bad, setBad] = React.useState(false);
  if (bad) return <span className="thumb-fallback" title="Image could not be loaded"><Icon.Image /></span>;
  return <img src={src} alt="" className="thumb" onError={() => setBad(true)} />;
}

/* ================================================================== */
/*  03 · Can AI read it?                                               */
/* ================================================================== */

const KIND_META: Record<"search" | "user" | "training", { title: string; sub: string }> = {
  search: { title: "AI search", sub: "Decide whether you can be cited in AI answers. Blocking these costs visibility." },
  user: { title: "AI assistants", sub: "Open your page live when someone asks about it. Blocking these breaks \"read this link\"." },
  training: { title: "Model training", sub: "Your call. Blocking trains-only bots does not hurt search or citations, so it is not scored." },
};

function Row({ ok, warn, label, detail }: { ok: boolean; warn?: boolean; label: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-line last:border-0">
      <span className="mt-[2px]" style={{ color: ok ? "var(--c-emerald)" : warn ? "var(--c-amber)" : "var(--c-rose)" }}>
        {ok ? <Icon.CheckCircle /> : warn ? <Icon.AlertTriangle /> : <Icon.XCircle />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium text-ink">{label}</div>
        {detail && <div className="text-[12.5px] text-mute mt-0.5 leading-relaxed">{detail}</div>}
      </div>
    </div>
  );
}

export function AiSection() {
  const { data } = useReport();
  const ai = data.aiReadiness;

  if (!ai || ai.pending) {
    return (
      <SectionFrame k="ai" answer="Checking crawler access, llms.txt and page structure…">
        <div className="bg-card border border-line rounded-[var(--r-lg)] p-5">
          <Pending label={ai === null ? "The AI readiness check failed for this scan." : "AI readiness is still running."} />
        </div>
      </SectionFrame>
    );
  }
  if (!ai.content) {
    return (
      <SectionFrame k="ai" answer="This scan was saved before the AI readiness check existed. Re-scan to see it.">
        <EmptyState icon={Icon.Bot} title="No AI readiness data" sub="Run a new scan of this site to check AI crawler access and content signals." />
      </SectionFrame>
    );
  }

  const c = ai.content;
  const e = ai.entity;
  const reach = ai.bots.filter((b) => b.kind !== "training");
  const blocked = reach.filter((b) => b.robots === "blocked");
  const serverBlocked = (ai.probe?.results || []).filter((r) => r.verdict === "blocked");
  const answer = blocked.length
    ? `Partly. robots.txt blocks ${blocked.map((b) => b.id).join(", ")}, so those assistants cannot cite you.`
    : serverBlocked.length
      ? `Not reliably. robots.txt allows AI bots, but your server answers ${serverBlocked.map((r) => r.bot).join(", ")} with an error.`
      : c.jsDependent
        ? "Mostly no. The main content only appears after JavaScript runs, and most AI crawlers do not run it."
        : e.hasOrganization && c.h2Count >= 2
          ? "Yes. AI crawlers can reach the page, read it without JavaScript, and tell who it is from."
          : "Yes, it is reachable, but it is not yet easy for AI to quote or attribute.";

  const rawRatio = c.renderedTextLength ? Math.round((Math.min(c.rawTextLength, c.renderedTextLength) / c.renderedTextLength) * 100) : 100;
  const groups = (["search", "user", "training"] as const).map((k) => ({ k, bots: ai.bots.filter((b) => b.kind === k) }));

  return (
    <SectionFrame k="ai" answer={answer}>
      <div>
        <SectionHead icon={Icon.Bot} sub={ai.robotsChecked ? "Read from robots.txt. No robots.txt means every bot is allowed." : "robots.txt could not be read, so access is unknown."}>AI crawler access</SectionHead>
        <div className="grid grid-cols-3 gap-[18px] max-lg:grid-cols-1">
          {groups.map(({ k, bots }) => (
            <div key={k} className="bg-card border border-line rounded-[var(--r-lg)] p-5">
              <div className="font-semibold text-[14px] text-ink">{KIND_META[k].title}</div>
              <div className="text-[12.5px] text-mute mt-1 mb-3 leading-relaxed">{KIND_META[k].sub}</div>
              <div className="flex flex-col">
                {bots.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 py-2 border-t border-line" title={b.note}>
                    <div className="min-w-0">
                      <div className="font-mono text-[12.5px] text-ink truncate">{b.id}</div>
                      <div className="text-[11.5px] text-mute">{b.org}</div>
                    </div>
                    <span className={`chip dot ${b.robots === "allowed" ? "pos" : b.robots === "blocked" ? (k === "training" ? "warn" : "neg") : ""}`}>
                      {b.robots === "allowed" ? "Allowed" : b.robots === "blocked" ? "Blocked" : "Unknown"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionHead icon={Icon.Server} sub="Fetches the page with each crawler's name and compares it to a normal browser request.">Does the server let them in?</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] px-5 py-2">
          {!ai.probe?.checked ? (
            <div className="py-4 text-[13.5px] text-mute">Not tested in this scan.</div>
          ) : (
            <>
              <Row ok={ai.probe.baseline != null && ai.probe.baseline < 400} warn label="Normal browser request" detail={ai.probe.baseline ? `HTTP ${ai.probe.baseline}` : "No response"} />
              {ai.probe.results.map((r) => (
                <Row
                  key={r.bot}
                  ok={r.verdict === "ok"}
                  warn={r.verdict === "inconclusive"}
                  label={<span className="font-mono">{r.bot}</span>}
                  detail={r.verdict === "ok" ? `HTTP ${r.status}. Same as a browser.` : r.verdict === "blocked" ? `HTTP ${r.status}. Turned away while browsers get the page. Check CDN or firewall bot rules.` : r.note || "Could not compare."}
                />
              ))}
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-[18px] max-lg:grid-cols-1">
        <div>
          <SectionHead icon={Icon.FileText} mb="mb-3.5">Can it be read?</SectionHead>
          <div className="bg-card border border-line rounded-[var(--r-lg)] px-5 py-2">
            <Row ok={!c.jsDependent && c.rawTextLength >= 200} warn={!c.jsDependent && c.rawTextLength < 200} label="Content is in the raw HTML" detail={c.jsDependent ? `Only ${rawRatio}% of the visible text exists before JavaScript runs. Most AI crawlers never see the rest.` : c.rawTextLength < 200 ? "Very little text on the page." : "The text is there without running any JavaScript."} />
            <Row ok={c.h2Count >= 2} warn={c.h2Count === 1} label={`${c.h2Count} section heading${c.h2Count === 1 ? "" : "s"} (H2)`} detail={c.questionHeadings ? `${c.questionHeadings} written as questions, which maps well to how people ask AI.` : "Question-style headings are easy for AI to match to a prompt."} />
            <Row ok={c.lists + c.tables > 0} warn label={`${c.lists} list${c.lists === 1 ? "" : "s"}, ${c.tables} table${c.tables === 1 ? "" : "s"}`} detail="Facts in lists and tables are the easiest to lift into an answer." />
            <Row ok={c.paragraphs > 0 && c.avgParagraphWords <= 80 && c.longParagraphs / Math.max(1, c.paragraphs) <= 0.2} warn={c.paragraphs === 0} label={c.paragraphs ? `Paragraphs average ${c.avgParagraphWords} words` : "No paragraph text found"} detail={c.longParagraphs ? `${c.longParagraphs} run over 120 words. Short, self-contained paragraphs get quoted.` : "Short, self-contained paragraphs get quoted."} />
            <Row ok={c.hasMain || c.hasArticle} warn label="Main content landmark" detail={c.hasMain || c.hasArticle ? "<main> or <article> marks where the content starts." : "Add <main> so parsers can skip menus and footers."} />
          </div>
        </div>

        <div>
          <SectionHead icon={Icon.Users} mb="mb-3.5">Who is it from?</SectionHead>
          <div className="bg-card border border-line rounded-[var(--r-lg)] px-5 py-2">
            <Row ok={e.hasOrganization} label={e.hasOrganization ? "Organization or Person markup" : "No Organization or Person markup"} detail={e.schemaTypes.length ? `Found: ${e.schemaTypes.slice(0, 6).join(", ")}` : "No structured data on the page."} />
            <Row ok={e.sameAs > 0} warn={!e.hasOrganization} label={e.sameAs ? `${e.sameAs} sameAs profile link${e.sameAs === 1 ? "" : "s"}` : "No sameAs profile links"} detail="Links your site to the same entity on LinkedIn, Wikipedia and similar profiles." />
            <Row ok={e.about || e.contact} warn label={e.about || e.contact ? "About or Contact page linked" : "No About or Contact link"} detail={`About ${e.about ? "yes" : "no"} · Contact ${e.contact ? "yes" : "no"} · Privacy ${e.privacy ? "yes" : "no"} · Terms ${e.terms ? "yes" : "no"}`} />
            {e.isArticle && <Row ok={e.hasAuthor} label={e.hasAuthor ? "Author named" : "No author named"} detail="Articles with a named author are easier to attribute." />}
            {e.isArticle && <Row ok={e.hasPublished && e.hasModified} warn={e.hasPublished || e.hasModified} label="Published and updated dates" detail={`Published ${e.hasPublished ? "yes" : "no"} · Updated ${e.hasModified ? "yes" : "no"}. Freshness matters for AI answers.`} />}
            <Row ok={!(ai.optOut.nosnippet || ai.optOut.maxSnippetZero)} label={ai.optOut.nosnippet || ai.optOut.maxSnippetZero ? "Snippets are restricted" : "No snippet restrictions"} detail={ai.optOut.tags.length ? `Opt-out tags found: ${ai.optOut.tags.join(", ")}` : "Nothing stops search or AI from quoting an excerpt."} />
          </div>
        </div>
      </div>

      <div>
        <SectionHead icon={Icon.FileText} sub="An optional plain-text guide for AI tools. No major AI search has confirmed using it yet.">llms.txt</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] px-5 py-2">
          {!ai.llms?.checked ? (
            <div className="py-4 text-[13.5px] text-mute">Not checked in this scan.</div>
          ) : (
            <Row ok={ai.llms.valid} warn={ai.llms.found} label={ai.llms.valid ? "llms.txt found and valid" : ai.llms.found ? "llms.txt found, but incomplete" : "No llms.txt"} detail={ai.llms.found ? `${ai.llms.bytes} characters, ${ai.llms.links} link${ai.llms.links === 1 ? "" : "s"}${ai.llms.hasTitle ? "" : ", no # title"}` : ai.llms.url || undefined} />
          )}
        </div>
      </div>
    </SectionFrame>
  );
}
