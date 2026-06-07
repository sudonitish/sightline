"use client";

import React, { useState, useRef, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon, Brand, type IconName } from "@/lib/icons";
import {
  ScoreRing,
  MetricBar,
  ProvenancePill,
  Bars,
  ratingOf,
  ratingColor,
  fmtMetric,
  scoreColor,
} from "@/components/charts";
import ThemeToggle from "@/components/ThemeToggle";
import { CountUp, Reveal, Stagger, staggerItem } from "@/components/motion";
import { Card, MetricCard, SectionHead, DataList, StatusBadge, Chip, EmptyState as UIEmptyState, Button } from "@/components/ui";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname;
  } catch {
    return (u || "").replace(/^https?:\/\//, "").split("/")[0];
  }
};

const scoreToGrade = (s: number) =>
  s >= 90 ? "A" : s >= 80 ? "B" : s >= 70 ? "C" : s >= 50 ? "D" : "F";

const fmtBytes = (b: number) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`;

function MarkdownText({ text }: { text: string }) {
  const parts = text.split(/(\[.*?\]\(.*?\)|`.*?`)/g);
  return (
    <>
      {parts.map((part, i) => {
        const link = part.match(/\[(.*?)\]\((.*?)\)/);
        if (link)
          return (
            <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="text-accent underline">
              {link[1]}
            </a>
          );
        const code = part.match(/`(.*?)`/);
        if (code)
          return (
            <code key={i} className="bg-bg2 text-[0.9em] font-mono rounded-[5px]" style={{ padding: "2px 5px" }}>
              {code[1]}
            </code>
          );
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="copy-btn"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? <Icon.Check /> : <Icon.Copy />} {done ? "Copied" : label}
    </button>
  );
}

// Use UIEmptyState from shared ui.tsx
const EmptyState = UIEmptyState;

/* ------------------------------------------------------------------ */
/*  Audit → severity grouping (shared SeverityList primitive)          */
/* ------------------------------------------------------------------ */

type Sev = "critical" | "high" | "medium" | "low" | "info" | "pass";
const SEV_ORDER: Sev[] = ["critical", "high", "medium", "low", "info", "pass"];
const SEV_LABEL: Record<Sev, string> = {
  critical: "Critical", high: "High priority", medium: "Medium", low: "Low", info: "Informative", pass: "Passed",
};
const sevColor = (s: Sev) =>
  s === "critical" || s === "high" ? "var(--c-rose)" : s === "medium" ? "var(--c-amber)" : s === "low" || s === "info" ? "var(--c-cyan)" : "var(--c-emerald)";

function auditSeverity(a: any): Sev {
  if (a.score === null || a.score === undefined) return "info";
  if (a.score >= 0.9) return "pass";
  if (a.score < 0.5) return (a.weight ?? 0) >= 10 ? "critical" : "high";
  return "medium";
}

function AuditDetails({ details }: { details: any }) {
  if (!details || !details.type) return null;
  if (details.type !== "table" && details.type !== "opportunity") return null;
  if (!details.headings || !details.items || details.items.length === 0) return null;
  return (
    <div className="overflow-x-auto mt-2.5 border border-line rounded-[10px]">
      <table className="tbl">
        <thead>
          <tr>{details.headings.map((h: any, i: number) => <th key={i}>{h.label || h.text}</th>)}</tr>
        </thead>
        <tbody>
          {details.items.slice(0, 15).map((item: any, i: number) => (
            <tr key={i}>
              {details.headings.map((h: any, j: number) => {
                let val: any = item[h.key];
                if (h.valueType === "url") val = val ? <a href={val} target="_blank" rel="noreferrer" className="text-accent break-all">{val}</a> : "";
                else if (h.valueType === "bytes") val = val ? `${Math.round(val / 1024)} KB` : "";
                else if (h.valueType === "ms") val = val ? `${Math.round(val)} ms` : "";
                else if (typeof val === "object" && val?.type === "node") val = val.snippet;
                else if (typeof val === "object" && val?.type === "link") val = <a href={val.url} target="_blank" rel="noreferrer" className="text-accent">{val.text}</a>;
                else if (typeof val === "object") val = "";
                return <td key={j} className="max-w-[360px] overflow-hidden text-ellipsis">{val}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SeverityRow({ audit }: { audit: any }) {
  const sev = auditSeverity(audit);
  const cleanDesc = (audit.description || "").replace(/\[Learn .*?\]\((.*?)\).*/, "").trim();
  const docLink = (audit.description || "").match(/\[Learn .*?\]\((.*?)\)/);
  return (
    <details className="sev-item">
      <summary>
        <span className="sev-dot" style={{ background: sevColor(sev) }} />
        <div className="sev-item-main">
          <div className="sev-item-title">
            <span>{audit.title}</span>
            <span className="inline-flex items-center gap-2">
              {audit.displayValue && <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-bg2 text-ink2">{audit.displayValue}</span>}
              <Icon.ChevronRight className="sev-chevron" />
            </span>
          </div>
        </div>
      </summary>
      <div className="sev-body">
        <MarkdownText text={cleanDesc} />
        <AuditDetails details={audit.details} />
        {docLink && (
          <a href={docLink[1]} target="_blank" rel="noreferrer" className="audit-link mt-2.5 inline-flex">
            Learn how to fix this <Icon.ArrowRight />
          </a>
        )}
      </div>
    </details>
  );
}

function SeverityList({ audits, searchable = true }: { audits: any[]; searchable?: boolean }) {
  const [q, setQ] = useState("");
  if (!audits || audits.length === 0) return <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 text-mute">No audit data available.</div>;

  const filtered = q
    ? audits.filter((a) => (a.title + " " + a.description).toLowerCase().includes(q.toLowerCase()))
    : audits;

  const groups: Record<Sev, any[]> = { critical: [], high: [], medium: [], low: [], info: [], pass: [] };
  filtered.forEach((a) => groups[auditSeverity(a)].push(a));

  return (
    <div>
      {searchable && (
        <div className="flex items-center gap-2 flex-wrap mb-4">
          <div className="flex-1 min-w-[180px] flex items-center gap-2 p-2 px-3 border border-line rounded-[var(--r-md)] bg-card">
            <Icon.Search />
            <input placeholder="Filter audits…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {SEV_ORDER.filter((s) => groups[s].length).map((s) => (
            <span key={s} className={`sev-pill ${s}`}>{groups[s].length} {SEV_LABEL[s].toLowerCase()}</span>
          ))}
        </div>
      )}
      {SEV_ORDER.filter((s) => s !== "pass" && groups[s].length > 0).map((s) => (
        <div key={s} className="mb-4">
          <div className="flex items-center gap-2.5 font-semibold text-[13px] pt-1 pb-3 text-ink2">
            <span className="sev-dot" style={{ background: sevColor(s), width: 10, height: 10, marginTop: 0 }} />
            {SEV_LABEL[s]}
            <span className="sev-pill" style={{ background: "var(--bg-2)", color: "var(--mute)" }}>{groups[s].length}</span>
          </div>
          {groups[s].map((a, i) => <SeverityRow key={i} audit={a} />)}
        </div>
      ))}
      {groups.pass.length > 0 && (
        <details className="sev-item" style={{ borderColor: "color-mix(in oklab, var(--c-emerald) 30%, transparent)" }}>
          <summary>
            <span className="sev-dot" style={{ background: "var(--c-emerald)" }} />
            <div className="sev-item-main">
              <div className="sev-item-title">
                <span className="text-c-emerald">{groups.pass.length} checks passed</span>
                <Icon.ChevronRight className="sev-chevron" />
              </div>
            </div>
          </summary>
          <div className="sev-body flex flex-col gap-2">
            {groups.pass.map((a, i) => (
              <div key={i} className="flex gap-2.5 items-center text-ink2">
                <span className="text-c-emerald"><Icon.CheckCircle /></span>
                <span className="font-medium">{a.title}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Phone mockup wrapper + social previews                             */
/* ------------------------------------------------------------------ */

function PhoneMockup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="phone-mock">
      <div className="title">{title}</div>
      <div className="phone-frame no-scrollbar">
        <div className="phone-notch" />
        <div className="phone-status">
          <span className="ml-2">9:41</span>
          <span className="flex gap-1 items-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21L15.6 16.2C14.6 15.4 13.4 15 12 15C10.6 15 9.4 15.4 8.4 16.2L12 21ZM12 3C7.95 3 4.21 4.5 1.2 7.1L3.6 10.3C5.9 8.2 8.8 7 12 7C15.2 7 18.1 8.2 20.4 10.3L22.8 7.1C19.79 4.5 16.05 3 12 3Z" /></svg>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z" /></svg>
          </span>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  JSON-LD Schema validator (with rich-result verdict)                */
/* ------------------------------------------------------------------ */

function SchemaValidator({ script }: { script: { raw: string; parsed: any[]; validation?: any[] } }) {
  const [path, setPath] = useState<{ name: string; obj: any }[]>([{ name: "Root", obj: script.parsed }]);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const codeRef = useRef<HTMLDivElement>(null);

  const currentObj = path[path.length - 1].obj;
  const lines = script.raw.split("\n");
  const isMinified = lines.length <= 2;
  const displayLines = isMinified ? JSON.stringify(script.parsed, null, 2).split("\n") : lines;

  const highlight = (key: string) => {
    const idx = displayLines.findIndex((l) => l.includes(`"${key}"`));
    if (idx !== -1) {
      setSelectedLine(idx);
      if (codeRef.current) codeRef.current.scrollTop = Math.max(0, idx * 20 - 100);
    }
  };
  const drill = (key: string, val: any) => {
    setPath([...path, { name: key, obj: val }]);
    highlight(key);
  };
  const renderRow = (k: string, v: any) => {
    const isObj = typeof v === "object" && v !== null;
    return (
      <div key={k} className={`schema-row${isObj ? " clickable" : ""}`} onClick={() => isObj && drill(k, v)}>
        <div className="k">{k}</div>
        <div className={`v${isObj ? " obj" : ""}`}>
          <span>{isObj ? (Array.isArray(v) ? `Array [${v.length}]` : v["@type"] || "Object") : String(v)}</span>
          {isObj && <span className="text-mute2">→</span>}
        </div>
      </div>
    );
  };
  const entries = (obj: any) => {
    if (Array.isArray(obj)) return obj.map((v, i) => renderRow(`[${i}]`, v));
    if (typeof obj === "object" && obj !== null)
      return Object.entries(obj).filter(([k]) => k !== "@context").map(([k, v]) => renderRow(k, v));
    return null;
  };

  return (
    <div className="mb-[18px]">
      {script.validation && script.validation.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2.5">
          {script.validation.map((v: any, i: number) => (
            <span key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium font-mono" style={{ background: v.richResultEligible ? "var(--t-emerald)" : v.richResultEligible === false ? "var(--t-rose)" : "var(--bg-2)", color: v.richResultEligible ? "var(--c-emerald)" : v.richResultEligible === false ? "var(--c-rose)" : "var(--ink-2)", border: "none" }}>
              <Icon.Tag /> {v.type}
              {v.richResultEligible === true && " · rich-result ready"}
              {v.richResultEligible === false && ` · missing ${v.requiredMissing.join(", ")}`}
              {v.known && v.richResultEligible && v.recommendedMissing.length > 0 && ` · add ${v.recommendedMissing.slice(0, 2).join(", ")}`}
            </span>
          ))}
        </div>
      )}
      <div className="schema-wrap">
        <div className="schema-code" ref={codeRef}>
          <div className="schema-code-head"><Icon.Code /> {isMinified ? "Auto-formatted JSON-LD (was minified)" : "Raw JSON-LD"}</div>
          <div className="py-3">
            {displayLines.map((line, i) => (
              <div key={i} className={`schema-line${selectedLine === i ? " sel" : ""}`}>
                <span className="ln">{i + 1}</span>
                <span className="code">{line}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="schema-gui">
          <div className="schema-crumbs">
            {path.map((p, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-mute2">/</span>}
                <button className={i === path.length - 1 ? "last" : ""} onClick={() => setPath(path.slice(0, i + 1))}>{p.name}</button>
              </React.Fragment>
            ))}
          </div>
          <div className="flex-1">{entries(currentObj)}</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  W3C validation                                                     */
/* ------------------------------------------------------------------ */

function RenderW3C({ w3cData }: { w3cData: any }) {
  if (!w3cData) return <div className="text-mute">W3C validation data not available.</div>;
  if (!w3cData.messages || w3cData.messages.length === 0) return <div className="badge green">Document passed W3C validation</div>;

  const errors = w3cData.messages.filter((m: any) => m.type === "error");
  const warnings = w3cData.messages.filter((m: any) => m.type === "info" && m.subType === "warning");
  const infos = w3cData.messages.filter((m: any) => m.type === "info" && m.subType !== "warning");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 items-center flex-wrap">
        <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-rose text-c-rose">{errors.length} errors</span>
        <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-t-amber text-c-amber">{warnings.length} warnings</span>
        <span className="inline-flex items-center px-2 py-[3px] rounded-[var(--r-sm)] text-[11.5px] font-semibold font-mono bg-bg2 text-ink2">{infos.length} info</span>
        {w3cData.validatedAgainst && <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap">validated against {w3cData.validatedAgainst}</span>}
      </div>
      <div className="max-h-[380px] overflow-y-auto border border-line rounded-[10px] no-scrollbar">
        <table className="tbl">
          <thead><tr><th style={{ width: 90 }}>Type</th><th style={{ width: 60 }}>Line</th><th>Message</th></tr></thead>
          <tbody>
            {w3cData.messages.slice(0, 50).map((m: any, i: number) => (
              <tr key={i}>
                <td>{m.type === "error" ? <span className="text-c-rose font-semibold">Error</span> : m.subType === "warning" ? <span className="text-c-amber font-semibold">Warning</span> : <span className="text-c-cyan font-semibold">Info</span>}</td>
                <td className="font-mono text-mute">{m.lastLine || "—"}</td>
                <td><div className="font-medium text-ink2">{m.message}</div>{m.extract && <code>{m.extract}</code>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {w3cData.messages.length > 50 && <div className="p-2.5 text-center text-mute text-[12px] bg-bg2">Showing 50 of {w3cData.messages.length} issues</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Treemap                                                            */
/* ------------------------------------------------------------------ */

function Treemap({ audits }: { audits: any[] }) {
  const resourceAudit = audits.find((a) => a.id === "resource-summary");
  if (!resourceAudit?.details?.items) return <EmptyState icon={Icon.Layers} title="No resource breakdown" sub="Lighthouse did not return a resource summary for this page." />;

  // "total" is the sum; "third-party" cross-cuts the type rows (overlaps script/image/…),
  // so both must be excluded or the partition double-counts.
  const items = resourceAudit.details.items
    .map((it: any) => ({ label: it.resourceType, size: it.transferSize }))
    .filter((i: any) => i.size > 0 && i.label !== "total" && i.label !== "third-party")
    .sort((a: any, b: any) => b.size - a.size);
  const total = items.reduce((s: number, i: any) => s + i.size, 0) || 1;
  // Teal + blue-gray palette — stays within M3 teal theme
  const colors = ["#00695c", "#00897b", "#009688", "#26a69a", "#455a64", "#37474f", "#4db6ac", "#546e7a"];

  const getRects = (list: any[], x: number, y: number, w: number, h: number, t: number): any[] => {
    if (list.length === 0) return [];
    if (list.length === 1) return [{ ...list[0], x, y, width: w, height: h }];
    const item = list[0];
    const ratio = item.size / t;
    if (w > h) { const w1 = w * ratio; return [{ ...item, x, y, width: w1, height: h }, ...getRects(list.slice(1), x + w1, y, w - w1, h, t - item.size)]; }
    const h1 = h * ratio; return [{ ...item, x, y, width: w, height: h1 }, ...getRects(list.slice(1), x, y + h1, w, h - h1, t - item.size)];
  };
  const rects = getRects(items, 0, 0, 1000, 520, total);

  return (
    <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
      <div className="flex justify-between items-start mb-5 flex-wrap gap-3">
        <SectionHead sub="Network payload by content type.">Resource treemap</SectionHead>
        <div className="text-right"><div className="text-ink font-extrabold text-[26px]" style={{ fontFamily: "var(--display)" }}>{(total / 1024).toFixed(1)} KB</div><div className="text-mute text-[12.5px]">Transferred</div></div>
      </div>
      <svg width="100%" height="520" viewBox="0 0 1000 520" style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--line)" }}>
        {rects.map((r, i) => {
          const pct = (r.size / total) * 100;
          return (
            <g key={i}>
              <rect x={r.x} y={r.y} width={r.width} height={r.height} fill={colors[i % colors.length]} stroke="var(--bg)" strokeWidth={2} />
              {r.width > 80 && r.height > 40 && <text x={r.x + 12} y={r.y + 26} fill="#fff" fontSize={14} fontWeight={700} style={{ textShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>{r.label}</text>}
              {r.width > 80 && r.height > 58 && <text x={r.x + 12} y={r.y + 46} fill="rgba(255,255,255,0.9)" fontSize={12} style={{ textShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>{(r.size / 1024).toFixed(1)} KB · {pct.toFixed(1)}%</text>}
            </g>
          );
        })}
      </svg>
      <div className="treemap-legend">
        {rects.map((r, i) => (
          <div key={i} className="item"><span className="sw" style={{ background: colors[i % colors.length] }} /><span className="text-ink2">{r.label}</span><span className="text-mute">{(r.size / 1024).toFixed(1)} KB</span></div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Core Web Vitals                                                    */
/* ------------------------------------------------------------------ */

const FIELD_METRICS = [
  { key: "LARGEST_CONTENTFUL_PAINT_MS", m: "LCP", title: "Largest Contentful Paint" },
  { key: "INTERACTION_TO_NEXT_PAINT", m: "INP", title: "Interaction to Next Paint" },
  { key: "CUMULATIVE_LAYOUT_SHIFT_SCORE", m: "CLS", title: "Cumulative Layout Shift" },
  { key: "FIRST_CONTENTFUL_PAINT_MS", m: "FCP", title: "First Contentful Paint" },
  { key: "EXPERIMENTAL_TIME_TO_FIRST_BYTE", m: "TTFB", title: "Time to First Byte" },
];

function FieldMetric({ metric, title, mkey }: { metric: any; title: string; mkey: string }) {
  if (!metric || metric.percentile === undefined || metric.percentile === null) return null;
  const cat = metric.category;
  const color = cat === "FAST" ? "var(--c-emerald)" : cat === "AVERAGE" ? "var(--c-amber)" : "var(--c-rose)";
  const isCls = mkey === "CLS";
  const value = isCls ? (metric.percentile / 100).toFixed(2) : metric.percentile >= 1000 ? `${(metric.percentile / 1000).toFixed(1)} s` : `${metric.percentile} ms`;
  return (
    <MetricCard label={<>{title} <ProvenancePill kind="field" /></>} value={value} valueColor={color}>
      <MetricBar distributions={metric.distributions} />
    </MetricCard>
  );
}

function LabMetric({ title, mkey, value, display }: { title: string; mkey: string; value: number | null; display?: string | null }) {
  const r = ratingOf(mkey, value);
  return (
    <MetricCard label={<>{title} <ProvenancePill kind="lab" /></>} value={display || fmtMetric(mkey, value)} valueColor={ratingColor(r)} />
  );
}

/* ------------------------------------------------------------------ */
/*  Navigation                                                         */
/* ------------------------------------------------------------------ */

const NAV: { id: string; label: string; icon: IconName }[] = [
  { id: "overview", label: "Overview", icon: "Home" },
  { id: "performance", label: "Performance", icon: "Zap" },
  { id: "weight", label: "Page weight", icon: "Layers" },
  { id: "seo", label: "SEO", icon: "Globe" },
  { id: "a11y", label: "Accessibility", icon: "Users" },
  { id: "social", label: "Social & schema", icon: "Share" },
  { id: "security", label: "Security", icon: "Shield" },
];

// Tab-level transition: pure opacity so no y-displacement causes height jumps.
// AnimatePresence mode="wait" ensures old tab exits before new one enters.
const tabFade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit:    { opacity: 0 },
  transition: { duration: 0.18 },
};
const fade = tabFade;

/* ------------------------------------------------------------------ */
/*  X-Ray — the page diagnosed in place                                */
/* ------------------------------------------------------------------ */

function XRay({ x, overall, grade, verdict, host, favicon }: { x: any; overall: number; grade: string; verdict: string; host: string; favicon: string }) {
  const [active, setActive] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const W = x.width || 1;
  const H = x.height || 1;
  const sev = (s: number) => (s < 0.5 ? "var(--c-rose)" : "var(--c-amber)");
  const go = (i: number) => {
    setActive(i);
    const f = x.findings[i];
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (wrap && stage) {
      const topPx = (f.rect.top / H) * wrap.scrollHeight;
      stage.scrollTo({ top: Math.max(0, topPx - stage.clientHeight / 2), behavior: "smooth" });
    }
  };
  return (
    <div className="xray">
      <div className="xray-stage no-scrollbar" ref={stageRef}>
        <div className="xray-imgwrap" ref={wrapRef}>
          <img src={x.shot} alt={`${host} — full page`} />
          {x.findings.map((f: any, i: number) => (
            <div
              key={`m${i}`}
              className="xray-marker"
              style={{
                left: `${(f.rect.left / W) * 100}%`,
                top: `${(f.rect.top / H) * 100}%`,
                width: `${(f.rect.width / W) * 100}%`,
                height: `${(f.rect.height / H) * 100}%`,
                borderColor: sev(f.score),
                background: active === i ? "rgba(255,255,255,0.06)" : "transparent",
                boxShadow: active === i ? "0 0 0 9999px rgba(0,0,0,0.55)" : "none",
                zIndex: active === i ? 2 : 1,
              }}
            />
          ))}
          {x.findings.map((f: any, i: number) => (
            <motion.button
              key={`p${i}`}
              className={`xray-pin${active === i ? " active" : ""}`}
              style={{ left: `${(f.rect.left / W) * 100}%`, top: `${(f.rect.top / H) * 100}%`, background: sev(f.score) }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.07, type: "spring", stiffness: 280, damping: 18 }}
              onClick={() => go(i)}
              title={f.title}
            >
              {i + 1}
            </motion.button>
          ))}
          <div className="xray-scan" />
        </div>
      </div>

      <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 xray-rail">
        <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute font-medium flex items-center gap-2">
          <img src={favicon} alt="" className="verdict-favicon" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} /> {host}
        </div>
        <div className="flex items-end gap-3.5 mt-2.5">
          <div className="xray-grade" style={{ color: scoreColor(overall) }}>{grade}</div>
          <div className="pb-2">
            <div className="font-extrabold text-[30px] leading-none" style={{ fontFamily: "var(--display)", color: scoreColor(overall) }}><CountUp value={overall} /></div>
            <div className="font-mono text-[11px] text-mute">/ 100</div>
          </div>
        </div>
        <div className="verdict-sub mt-2.5 mb-3.5">{verdict}</div>
        <div className="text-[13px] font-medium text-ink2 flex items-center gap-2 mb-2">
          {x.findings.length ? `${x.findings.length} issues located on the page` : "Clean — nothing to pin"}
        </div>
        <div className="xray-findlist no-scrollbar">
          {x.findings.map((f: any, i: number) => (
            <button key={i} className={`xray-find${active === i ? " active" : ""}`} onClick={() => go(i)}>
              <span className="num" style={{ background: sev(f.score) }}>{i + 1}</span>
              <span className="min-w-0">
                <span className="block font-semibold text-[13px] text-ink overflow-hidden text-ellipsis whitespace-nowrap">{f.title}</span>
                <span className="text-[11.5px] text-mute">{f.category}{f.displayValue ? ` · ${f.displayValue}` : ""}</span>
              </span>
            </button>
          ))}
          {!x.findings.length && (
            <div className="text-c-emerald flex gap-2 items-center py-2 font-semibold text-[13.5px]">
              <Icon.CheckCircle /> No location-tagged issues.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Score computation                                                  */
/* ------------------------------------------------------------------ */

function securityScore(data: any) {
  if (!data.security?.available) return null;
  const core = ["Content-Security-Policy", "Strict-Transport-Security", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"];
  const present = core.filter((k) => data.security.headers[k]?.present).length;
  const httpsOk = data.security.https ? 1 : 0;
  const noMixed = data.security.mixedContent.length === 0 ? 1 : 0;
  return Math.round(((present / core.length) * 0.6 + httpsOk * 0.25 + noMixed * 0.15) * 100);
}
function structuredScore(data: any) {
  const blocks = data.schema?.jsonLdScripts?.flatMap((s: any) => s.validation || []) || [];
  const known = blocks.filter((b: any) => b.known);
  if (known.length) return Math.round((known.filter((b: any) => b.richResultEligible).length / known.length) * 100);
  if (blocks.length) return 70;
  if (data.schema?.hasMicrodata || data.schema?.hasRdfa) return 50;
  return 0;
}
function structuralSeoScore(data: any) {
  const t = data.seo?.title?.charCount || 0;
  const d = data.seo?.description?.charCount || 0;
  const checks = [
    t > 0 && t <= 60, d >= 50 && d <= 160, !data.seo?.headings?.missingH1, !data.seo?.headings?.multipleH1,
    !!data.seo?.canonical?.href, !!data.seo?.lang, !!data.seo?.viewport, data.images?.missingAlt === 0,
    data.indexability?.indexable, !!data.social?.ogTitle,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

/* ------------------------------------------------------------------ */
/*  Main report                                                        */
/* ------------------------------------------------------------------ */

export default function Report({ data, onNewScan }: { data: any; onNewScan: () => void }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [psiDevice, setPsiDevice] = useState<"mobile" | "desktop">("mobile");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const psiOk = !data.psiResults?.failed;
  const v = psiOk ? data.psiResults[psiDevice] : null;
  const xray = v?.xray?.shot ? v.xray : null;
  const host = data.meta?.host || hostOf(data.meta?.targetUrl || data.targetUrl || "");
  const navLabel = NAV.find((n) => n.id === activeTab)?.label || "Overview";
  const favicon = data.seo?.favicon || `https://s2.googleusercontent.com/s2/favicons?domain=${host}&sz=64`;

  const summary = useMemo(() => {
    const secScore = securityScore(data);
    const strScore = structuredScore(data);
    const cards: { key: string; label: string; icon: IconName; tab: string; score: number | null; issues: number }[] = [
      { key: "perf", label: "Performance", icon: "Zap", tab: "performance", score: v?.performance.score ?? null, issues: v ? v.performance.audits.filter((a: any) => a.score !== null && a.score < 0.9).length : 0 },
      { key: "seo", label: "SEO", icon: "Globe", tab: "seo", score: v?.seo.score ?? structuralSeoScore(data), issues: v ? v.seo.audits.filter((a: any) => a.score !== null && a.score < 0.9).length : 0 },
      { key: "a11y", label: "Accessibility", icon: "Users", tab: "a11y", score: v?.accessibility.score ?? null, issues: v ? v.accessibility.audits.filter((a: any) => a.score !== null && a.score < 0.9).length : 0 },
      { key: "bp", label: "Best practices", icon: "CheckCircle", tab: "security", score: v?.bestPractices.score ?? null, issues: v ? v.bestPractices.audits.filter((a: any) => a.score !== null && a.score < 0.9).length : 0 },
      { key: "sec", label: "Security", icon: "Shield", tab: "security", score: secScore, issues: data.security?.available ? Object.values(data.security.headers).filter((h: any) => !h.present && !h.info).length : 0 },
      { key: "str", label: "Structured data", icon: "Layers", tab: "social", score: strScore, issues: (data.schema?.jsonLdScripts?.flatMap((s: any) => s.validation || []).filter((b: any) => b.richResultEligible === false).length) || 0 },
    ];
    return cards;
  }, [data, v]);

  const overall = useMemo(() => {
    const nums = summary.map((s) => s.score).filter((s): s is number => s !== null);
    return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
  }, [summary]);

  const verdict = useMemo(() => {
    const weak = summary.filter((s) => s.score !== null && s.score < 70).map((s) => s.label.toLowerCase());
    const strong = summary.filter((s) => s.score !== null && s.score >= 90).map((s) => s.label.toLowerCase());
    if (!weak.length && strong.length) return `Excellent across the board — strong ${strong.slice(0, 3).join(", ")}.`;
    if (weak.length) return `Solid foundation, but ${weak.slice(0, 2).join(" and ")} need attention.`;
    return "A balanced result with room to improve across several areas.";
  }, [summary]);

  // Highest-impact issues across categories (weight × failure), for the "Fix first" tile.
  const topIssues = useMemo(() => {
    if (!v) return [] as any[];
    const cats = [
      { key: "performance", cat: "Performance", tab: "performance" },
      { key: "seo", cat: "SEO", tab: "seo" },
      { key: "accessibility", cat: "Accessibility", tab: "a11y" },
      { key: "bestPractices", cat: "Best practices", tab: "security" },
    ];
    const all: any[] = [];
    for (const c of cats) {
      const audits = v[c.key]?.audits || [];
      for (const a of audits) {
        if (a.score !== null && a.score < 0.9) {
          const impact = (a.weight || 1) * (1 - a.score);
          const color = a.score < 0.5 ? "var(--c-rose)" : "var(--c-amber)";
          all.push({ title: a.title, cat: c.cat, tab: c.tab, displayValue: a.displayValue, impact, color });
        }
      }
    }
    return all.sort((x, y) => y.impact - x.impact).slice(0, 5);
  }, [v]);

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className={`sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="sidebar-head">
          <span className="logo"><span className="logo-mark"><Icon.Zap /></span> Atlas</span>
          <button className="icon-btn sidebar-close" style={{ width: 30, height: 30 }} onClick={() => setSidebarOpen(false)}><Icon.X /></button>
        </div>
        <div className="px-3.5 flex flex-col gap-0.5 flex-1 overflow-y-auto">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-mute2 px-3 py-3 font-medium">Report</div>
          {NAV.map((n) => {
            const I = Icon[n.icon];
            return (
              <button key={n.id} className={`nav-item${activeTab === n.id ? " active" : ""}`} onClick={() => { setActiveTab(n.id); setSidebarOpen(false); }}>
                <I /><span>{n.label}</span>
              </button>
            );
          })}
        </div>
        <div className="sidebar-user">
          <div className="sidebar-user-avatar">{(host || "?").charAt(0)}</div>
          <div className="sidebar-user-meta min-w-0">
            <b>{host}</b>
            <span>Latest scan</span>
          </div>
        </div>
      </aside>
      <div className={`sidebar-backdrop${sidebarOpen ? " open" : ""}`} onClick={() => setSidebarOpen(false)} />

      {/* Main */}
      <div className="main">
        <div
          className="sticky top-0 z-[15] flex items-center gap-3.5 px-6 py-4 border-b border-line backdrop-blur-md"
          style={{ background: "color-mix(in oklab, var(--bg) 94%, transparent)" }}
        >
          <button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)}><Icon.Menu /></button>
          <div className="breadcrumb"><span className="crumb">{host}</span><span className="sep">/</span><span className="here">{navLabel}</span></div>
          <div className="ml-auto flex gap-2 items-center">
            {psiOk && (activeTab === "overview" || activeTab === "performance" || activeTab === "seo" || activeTab === "a11y") && (
              <div className="toggle-group">
                <button className={psiDevice === "mobile" ? "active" : ""} onClick={() => setPsiDevice("mobile")}><Icon.Smartphone /> Mobile</button>
                <button className={psiDevice === "desktop" ? "active" : ""} onClick={() => setPsiDevice("desktop")}><Icon.Monitor /> Desktop</button>
              </div>
            )}
            <ThemeToggle />
            <button className="icon-btn" title="Copy JSON" onClick={() => navigator.clipboard?.writeText(JSON.stringify(data, null, 2))}><Icon.Copy /></button>
            <Button variant="outlined" size="sm" icon="download" onClick={() => window.print()}>Export</Button>
            <button
              onClick={onNewScan}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-3.5 h-[34px] rounded-full border border-line bg-card text-[13px] font-medium text-ink2 hover:border-accent hover:text-accent transition-colors duration-150 cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-rounded text-accent-ink" style={{ fontSize: 14, lineHeight: 1 }}>add</span>
              </span>
              New scan
            </button>
          </div>
        </div>

        <div className="page-head">
          <div>
            <span className="eyebrow">— {navLabel}</span>
            <h1>{host}</h1>
            <div className="sub">{data.seo?.title?.text || "Diagnostic report"}</div>
          </div>
        </div>

        <div className="page">
          {data.meta?.type === "html" && (
            <div className="p-3.5 rounded-[var(--r-md)] font-medium text-[13.5px] flex items-center gap-2.5 bg-t-cyan text-c-cyan">
              <Icon.Code /> Analysing pasted HTML. Performance, Core Web Vitals, security headers and redirect data require a live URL.
            </div>
          )}

          <AnimatePresence mode="wait">

          {/* ========== OVERVIEW (bento) ========== */}
          {activeTab === "overview" && (
            <motion.div key="overview" {...tabFade} className="grid grid-cols-12 gap-4 auto-rows-auto max-[920px]:grid-cols-6 max-[600px]:grid-cols-1">
              {/* Hero — X-Ray when located findings exist, else verdict tile */}
              {xray ? (
                <motion.div className="col-span-12 max-[920px]:col-span-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}>
                  <div className="meta-strip mt-0 mb-3.5">
                    {data.meta?.statusCode > 0 && <span className={`meta-chip ${data.meta.statusCode < 400 ? "ok" : "bad"}`}><Icon.Activity /> {data.meta.statusCode}</span>}
                    {data.redirectChain?.length > 1 && <span className="meta-chip warn"><Icon.ArrowRight /> {data.redirectChain.length - 1} redirect{data.redirectChain.length > 2 ? "s" : ""}</span>}
                    {data.meta?.httpVersion && <span className="meta-chip"><Icon.Wifi /> {data.meta.httpVersion}</span>}
                    {data.meta?.responseTimeMs != null && <span className="meta-chip"><Icon.Clock /> {data.meta.responseTimeMs} ms</span>}
                    {data.meta?.pageWeightBytes != null && <span className="meta-chip"><Icon.Database /> {fmtBytes(data.meta.pageWeightBytes)}</span>}
                    <span className={`meta-chip ${data.security?.https ? "ok" : "bad"}`}><Icon.Lock /> {data.security?.https ? "HTTPS" : "No HTTPS"}</span>
                    <span className={`meta-chip ${data.indexability?.indexable ? "ok" : "bad"}`}><Icon.Eye /> {data.indexability?.indexable ? "Indexable" : "Noindex"}</span>
                  </div>
                  <XRay x={xray} overall={overall} grade={scoreToGrade(overall)} verdict={verdict} host={host} favicon={favicon} />
                </motion.div>
              ) : (
                <motion.div
                  className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 col-span-5 max-[920px]:col-span-6 flex flex-col justify-between gap-[22px] min-h-[280px]"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  style={{ padding: 28 }}
                >
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute font-medium flex items-center gap-2 mb-5">
                      <img src={favicon} alt="" className="verdict-favicon" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
                      {host}
                    </div>
                    <div className="flex items-end gap-4">
                      <div className="verdict-num text-[92px]" style={{ color: scoreColor(overall) }}><CountUp value={overall} duration={1.1} /></div>
                      <div className="verdict-grade text-[13px] pb-4" style={{ color: scoreColor(overall) }}>Grade {scoreToGrade(overall)}</div>
                    </div>
                    <div className="verdict-sub mt-3 text-[15.5px]">{verdict}</div>
                  </div>
                  <div className="meta-strip">
                    {data.meta?.statusCode > 0 && <span className={`meta-chip ${data.meta.statusCode < 400 ? "ok" : "bad"}`}><Icon.Activity /> {data.meta.statusCode}</span>}
                    {data.redirectChain?.length > 1 && <span className="meta-chip warn"><Icon.ArrowRight /> {data.redirectChain.length - 1} redirect{data.redirectChain.length > 2 ? "s" : ""}</span>}
                    {data.meta?.httpVersion && <span className="meta-chip"><Icon.Wifi /> {data.meta.httpVersion}</span>}
                    {data.meta?.responseTimeMs != null && <span className="meta-chip"><Icon.Clock /> {data.meta.responseTimeMs} ms</span>}
                    {data.meta?.pageWeightBytes != null && <span className="meta-chip"><Icon.Database /> {fmtBytes(data.meta.pageWeightBytes)}</span>}
                    <span className={`meta-chip ${data.security?.https ? "ok" : "bad"}`}><Icon.Lock /> {data.security?.https ? "HTTPS" : "No HTTPS"}</span>
                    <span className={`meta-chip ${data.indexability?.indexable ? "ok" : "bad"}`}><Icon.Eye /> {data.indexability?.indexable ? "Indexable" : "Noindex"}</span>
                  </div>
                </motion.div>
              )}

              {/* Category tiles — no whileInView, dashboard data must show immediately */}
              <motion.div
                className={xray ? "col-span-12 max-[920px]:col-span-6" : "col-span-7 max-[920px]:col-span-6"}
                style={{ display: "grid", gridTemplateColumns: xray ? "repeat(6, 1fr)" : "repeat(3, 1fr)", gap: 16 }}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              >
                {summary.map((s, idx) => {
                  const I = Icon[s.icon];
                  return (
                    <motion.button
                      key={s.key}
                      className="summary-card"
                      onClick={() => setActiveTab(s.tab)}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.12 + idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <div className="sc-top"><span className="sc-label"><I /> {s.label}</span></div>
                      <div className="sc-score" style={{ color: s.score === null ? "var(--mute-2)" : scoreColor(s.score) }}>
                        {s.score === null ? "—" : <CountUp value={s.score} duration={0.9} />}
                      </div>
                      <div className="sc-bar">
                        <motion.i initial={{ width: 0 }} animate={{ width: `${s.score ?? 0}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.25 }} style={{ display: "block", height: "100%", borderRadius: 99, background: s.score === null ? "var(--line-2)" : scoreColor(s.score) }} />
                      </div>
                      <div className="sc-meta">{s.score === null ? "Not available" : s.issues > 0 ? `${s.issues} issue${s.issues > 1 ? "s" : ""}` : "No issues"}</div>
                    </motion.button>
                  );
                })}
              </motion.div>

              {/* Core Web Vitals — immediate render */}
              {v?.crux && (
                <motion.div className="col-span-7 max-[920px]:col-span-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.2 }}>
                  <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 h-full">
                    <SectionHead icon={Icon.Activity} mb="mb-1" trailing={<ProvenancePill kind="field" />}>Core Web Vitals</SectionHead>
                    <div className="text-[13px] text-mute font-medium mb-4">28-day field data from Chrome User Experience Report.</div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
                      {FIELD_METRICS.slice(0, 3).map((f) => <FieldMetric key={f.key} metric={v.crux[f.key]} title={f.title} mkey={f.m} />)}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Fix first — immediate render */}
              <motion.div className={v?.crux ? "col-span-5 max-[920px]:col-span-6" : "col-span-12 max-[920px]:col-span-6"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.22 }}>
                <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 h-full">
                  <SectionHead icon={Icon.Zap}>Fix these first</SectionHead>
                  {topIssues.length ? (
                    <div className="flex flex-col gap-1">
                      {topIssues.map((t, i) => (
                        <button key={i} onClick={() => setActiveTab(t.tab)} className="flex items-start gap-3 py-[11px] text-left w-full" style={{ borderBottom: i < topIssues.length - 1 ? "1px solid var(--hairline)" : "none" }}>
                          <span className="sev-dot" style={{ background: t.color, marginTop: 5 }} />
                          <span className="flex-1 min-w-0">
                            <span className="block font-semibold text-[13.5px] text-ink">{t.title}</span>
                            <span className="text-[12px] text-mute">{t.cat}{t.displayValue ? ` · ${t.displayValue}` : ""}</span>
                          </span>
                          <Icon.ArrowRight className="text-mute2 mt-[3px]" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 text-c-emerald font-semibold text-[14px] py-2"><Icon.CheckCircle /> No high-impact issues found.</div>
                  )}
                </div>
              </motion.div>

              {/* Screenshot (only when X-Ray isn't shown) */}
              {!xray && v?.screenshot && (
                <motion.div className="col-span-12 max-[920px]:col-span-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.3 }}>
                  <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
                    <div className="card-head">
                      <div className="card-title flex items-center gap-2">
                        {psiDevice === "mobile" ? <Icon.Smartphone /> : <Icon.Monitor />} Rendered preview — {psiDevice}
                      </div>
                      <span className="card-sub mt-0">Captured by Lighthouse · switch device above</span>
                    </div>
                    <div className="bg-bg2 max-h-[720px] overflow-y-auto flex justify-center no-scrollbar" style={{ padding: psiDevice === "mobile" ? "16px 0" : 0 }}>
                      <img src={v.screenshot} alt={`${psiDevice} render`} style={{ width: "auto", maxWidth: psiDevice === "mobile" ? 390 : "100%", height: "auto", display: "block", borderRadius: psiDevice === "mobile" ? 10 : 0 }} />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* W3C */}
              <motion.div className="col-span-12 max-[920px]:col-span-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.35 }}>
                <SectionHead icon={Icon.FileText}>W3C HTML validation</SectionHead>
                <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5"><RenderW3C w3cData={data.w3cData} /></div>
              </motion.div>
            </motion.div>
          )}

          {/* ========== PERFORMANCE ========== */}
          {activeTab === "performance" && (
            <motion.div key="performance" {...tabFade}>
            {v ? (
              <div className="flex flex-col gap-6">
                <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 grid grid-cols-[auto_1fr] gap-7 items-center p-6">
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
                  <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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
            ) : (
              <EmptyState icon={Icon.Zap} title="Performance data unavailable" sub={data.psiResults?.errorMsg || "Lighthouse requires a live URL."} />
            )}
            </motion.div>
          )}

          {/* ========== PAGE WEIGHT ========== */}
          {activeTab === "weight" && (
            <motion.div key="weight" {...tabFade}>
              <WeightTab data={data} v={v} />
            </motion.div>
          )}

          {/* ========== SEO ========== */}
          {activeTab === "seo" && (
            <motion.div key="seo" {...tabFade}>
              <SeoTab data={data} v={v} favicon={favicon} host={host} />
            </motion.div>
          )}

          {/* ========== ACCESSIBILITY ========== */}
          {activeTab === "a11y" && (
            <motion.div key="a11y" {...tabFade}>
              <A11yTab data={data} v={v} />
            </motion.div>
          )}

          {/* ========== SOCIAL & SCHEMA ========== */}
          {activeTab === "social" && (
            <motion.div key="social" {...tabFade}>
              <SocialTab data={data} host={host} favicon={favicon} />
            </motion.div>
          )}

          {/* ========== SECURITY ========== */}
          {activeTab === "security" && (
            <motion.div key="security" {...tabFade}>
              <SecurityTab data={data} v={v} />
            </motion.div>
          )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  SEO tab                                                            */
/* ================================================================== */

function LengthMeter({ count, ideal, max }: { count: number; ideal: number; max: number }) {
  const pct = Math.min(100, (count / max) * 100);
  const color = count === 0 ? "var(--c-rose)" : count <= ideal ? "var(--c-emerald)" : count <= max ? "var(--c-amber)" : "var(--c-rose)";
  return <div className="h-2 rounded-full bg-bg2 overflow-hidden mt-2.5"><i style={{ width: `${pct}%`, background: color }} /></div>;
}

function MetaTable({ meta }: { meta: Record<string, string> }) {
  const [q, setQ] = useState("");
  const rows = Object.entries(meta).filter(([k, val]) => (k + val).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap mb-4"><div className="flex-1 min-w-[180px] flex items-center gap-2 p-2 px-3 border border-line rounded-[var(--r-md)] bg-card"><Icon.Search /><input placeholder="Filter meta tags…" value={q} onChange={(e) => setQ(e.target.value)} /></div><span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap">{Object.keys(meta).length} tags</span></div>
      <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
        <div className="max-h-[420px] overflow-y-auto no-scrollbar">
          <table className="tbl">
            <thead><tr><th style={{ width: 240 }}>Name / property</th><th>Content</th></tr></thead>
            <tbody>{rows.map(([k, val]) => <tr key={k}><td className="font-mono text-ink2 font-semibold">{k}</td><td className="break-words">{val}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function WeightTab({ data, v }: { data: any; v: any }) {
  const audits = v?.performance?.audits || [];
  const find = (id: string) => audits.find((a: any) => a.id === id);
  const domSize = find("dom-size");
  const tbw = find("total-byte-weight");
  const resSummary = find("resource-summary");
  const totalRow = resSummary?.details?.items?.find((i: any) => i.resourceType === "total");
  const totalRequests = totalRow?.requestCount ?? null;
  const totalTransfer = totalRow?.transferSize ?? tbw?.numericValue ?? null;
  const largest = (tbw?.details?.items || []).slice(0, 15);

  return (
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

      {v ? <Treemap audits={audits} /> : <EmptyState icon={Icon.Layers} title="No resource breakdown" sub="Per-resource transfer sizes come from Lighthouse and need a live URL." />}

      {largest.length > 0 && (
        <div>
          <SectionHead icon={Icon.Database}>Largest resources</SectionHead>
          <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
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
  );
}

function SeoTab({ data, v, favicon, host }: { data: any; v: any; favicon: string; host: string }) {
  const seo = data.seo || {};
  const t = seo.title || {};
  const d = seo.description || {};
  const heads = seo.headings || { tree: [], counts: [] };

  return (
    <div className="flex flex-col gap-[26px]">
      {/* SERP preview */}
      <div>
        <SectionHead icon={Icon.Search}>Google result preview</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 max-w-[640px]">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="g-m-icon" style={{ width: 26, height: 26 }}><img src={favicon} alt="" style={{ width: "100%", height: "100%" }} /></div>
            <div><div className="text-[13px] text-ink font-medium">{host}</div><div className="text-[12px] text-mute">{data.meta?.finalUrl}</div></div>
          </div>
          <div className="text-[20px] leading-[1.3] mb-1" style={{ color: "#1a0dab" }}>{t.text || "Missing title tag"}</div>
          <div className="text-[14px] text-ink2 leading-[1.5]">{d.text || "No meta description — Google will synthesise a snippet from page text."}</div>
        </div>
      </div>

      {/* Indexability + redirects + robots.txt */}
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
          <SectionHead icon={Icon.ArrowRight}>Redirect chain</SectionHead>
          {data.redirectChain?.length > 0 ? data.redirectChain.map((h: any, i: number) => (
            <div key={i} className="hop flex items-center gap-3 py-2.5 border-b border-hairline"><span className={`status s${String(h.status || 0).charAt(0)}`}>{h.status || "—"}</span><span className="url">{h.url}</span></div>
          )) : <div className="text-mute">No redirects — served directly.</div>}
        </div>
      </div>

      {/* Title / description */}
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
          <SectionHead icon={Icon.Type} trailing={<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap" style={{ color: t.charCount > 60 || t.charCount === 0 ? "var(--c-rose)" : "var(--c-emerald)" }}>{t.charCount} chars · {t.pixelWidth}px</span>}>Title tag</SectionHead>
          <div className="my-3 text-[14px] text-ink">{t.text || <span className="text-c-rose">Missing</span>}</div>
          <LengthMeter count={t.charCount || 0} ideal={60} max={70} />
          <div className="text-[12px] text-mute mt-2">Aim for under 60 characters / ~580px so Google won’t truncate.</div>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
          <SectionHead icon={Icon.AlignLeft} trailing={<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--r-sm)] text-[11.5px] font-medium bg-transparent text-ink2 border border-line2 font-mono whitespace-nowrap" style={{ color: d.charCount > 160 || d.charCount < 50 ? "var(--c-amber)" : "var(--c-emerald)" }}>{d.charCount} chars · {d.pixelWidth}px</span>}>Meta description</SectionHead>
          <div className="my-3 text-[14px] text-ink">{d.text || <span className="text-c-rose">Missing</span>}</div>
          <LengthMeter count={d.charCount || 0} ideal={160} max={180} />
          <div className="text-[12px] text-mute mt-2">Aim for 50–160 characters to fill the snippet without truncation.</div>
        </div>
      </div>

      {/* Headings */}
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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

      {/* Canonical / i18n / technical detail grid */}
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

      {/* Link inventory */}
      <div>
        <SectionHead icon={Icon.Link} sub={`${data.links?.total || 0} links · ${data.links?.internal || 0} internal · ${data.links?.external || 0} external · ${data.links?.nofollow || 0} nofollow · ${data.links?.empty || 0} empty · ${data.links?.nonDescriptive || 0} non-descriptive`}>Link inventory</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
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

      {/* Image audit */}
      <div>
        <SectionHead icon={Icon.Image} sub={`${data.images?.total || 0} images · ${data.images?.missingAlt || 0} missing alt · ${data.images?.missingDims || 0} missing dimensions (CLS risk)`}>Image audit</SectionHead>
        {data.images?.missingAltExtracts?.length > 0 && (
          <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 mb-3.5" style={{ borderColor: "color-mix(in oklab, var(--c-rose) 30%, transparent)" }}>
            <div className="font-semibold text-c-rose mb-2.5 flex items-center gap-2"><Icon.AlertTriangle /> Images missing alt text</div>
            <div className="flex flex-col gap-2">
              {data.images.missingAltExtracts.map((ex: string, i: number) => <code key={i} className="block bg-bg2 text-ink2 break-all rounded-[8px] text-[11.5px] font-mono" style={{ padding: "8px 10px" }}>{ex}</code>)}
            </div>
          </div>
        )}
        {data.images?.items?.length > 0 && (
          <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
            <div className="max-h-[360px] overflow-y-auto no-scrollbar">
              <table className="tbl">
                <thead><tr><th style={{ width: 70 }}>Preview</th><th>Source</th><th>Alt</th><th style={{ width: 90 }}>Dims</th><th style={{ width: 80 }}>Loading</th></tr></thead>
                <tbody>
                  {data.images.items.slice(0, 60).map((im: any, i: number) => (
                    <tr key={i}>
                      <td>{im.src ? <img src={im.src} alt="" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 6, background: "var(--bg-2)" }} onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0.2")} /> : "—"}</td>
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

      {/* Full meta */}
      <div>
        <SectionHead icon={Icon.List}>All meta tags</SectionHead>
        <MetaTable meta={data.fullMeta || {}} />
      </div>

      {/* Lighthouse SEO audits */}
      {v && (
        <div>
          <SectionHead icon={Icon.Globe}>Lighthouse SEO audits</SectionHead>
          <SeverityList audits={v.seo.audits} />
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Accessibility tab                                                  */
/* ================================================================== */

function A11yTab({ data, v }: { data: any; v: any }) {
  const lm = data.landmarks || {};
  const landmarkRows = [
    { k: "main", has: lm.hasMain }, { k: "nav", has: lm.hasNav }, { k: "header", has: lm.hasHeader },
    { k: "footer", has: lm.hasFooter }, { k: "article", has: lm.hasArticle }, { k: "aside", has: lm.hasAside },
  ];
  const contrastAudit = v?.accessibility?.audits?.find((a: any) => a.id === "color-contrast");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-[18px] max-md:grid-cols-1">
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 flex items-center gap-5">
          {v ? <ScoreRing value={v.accessibility.score} /> : <div className="text-center text-mute"><Icon.Users /></div>}
          <div><SectionHead mb="mb-1.5">Accessibility</SectionHead><div className="text-mute text-[13.5px]">{v ? `${v.accessibility.audits.filter((a: any) => a.score !== null && a.score < 0.9).length} issues found by Lighthouse on a ${"mobile"} profile.` : "Lighthouse a11y scoring requires a live URL."}</div></div>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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

      <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5 flex justify-between items-center flex-wrap gap-3">
        <SectionHead mb="" sub={`${(data.images?.total || 0) - (data.images?.missingAlt || 0)} of ${data.images?.total || 0} images have alt text.`}>Image alt coverage</SectionHead>
        <span className="inline-flex items-center px-3 py-1.5 rounded-[var(--r-sm)] text-[14px] font-semibold font-mono" style={{ background: data.images?.missingAlt ? "var(--t-rose)" : "var(--t-emerald)", color: data.images?.missingAlt ? "var(--c-rose)" : "var(--c-emerald)" }}>{data.images?.missingAlt || 0} missing</span>
      </div>

      {v ? (
        <div>
          <SectionHead icon={Icon.Users}>Lighthouse accessibility audits</SectionHead>
          <SeverityList audits={v.accessibility.audits} />
        </div>
      ) : <EmptyState icon={Icon.Users} title="No Lighthouse a11y data" sub="Detailed accessibility audits require a live URL." />}
    </div>
  );
}

/* ================================================================== */
/*  Social & schema tab                                                */
/* ================================================================== */

function SocialTab({ data, host, favicon }: { data: any; host: string; favicon: string }) {
  const s = data.social || {};
  return (
    <div className="flex flex-col gap-[30px]">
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
                  <div style={{ fontSize: 14 }}><b style={{ color: "#0f1419" }}>Atlas</b> <span style={{ color: "#536471" }}>@{s.twitterSite?.replace("@", "") || host.split(".")[0]} · 1h</span></div>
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
              <div style={{ alignSelf: "center", fontSize: 11, color: "#8e8e93", marginBottom: 16, fontWeight: 500 }}>Today 9:41 AM</div>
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
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
          <SectionHead icon={Brand.Facebook}>Open Graph tags</SectionHead>
          <ul className="data-list">
            <li><span>og:title</span><span>{s.ogTitle ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:description</span><span>{s.ogDescription ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:image</span><span>{s.ogImage ? "Set" : <span className="text-c-rose">Missing</span>}</span></li>
            <li><span>og:type</span><span>{s.ogType || "—"}</span></li>
            <li><span>og:site_name</span><span>{s.ogSiteName || "—"}</span></li>
          </ul>
        </div>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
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
    </div>
  );
}

/* ================================================================== */
/*  Security tab                                                       */
/* ================================================================== */

function SecurityTab({ data, v }: { data: any; v: any }) {
  const sec = data.security || {};
  if (!sec.available) return <EmptyState icon={Icon.Shield} title="Security analysis needs a live URL" sub="Response headers, cookies and mixed-content checks aren't available for pasted HTML." />;
  const vulnAudit = v?.bestPractices?.audits?.find((a: any) => a.id === "js-libraries" || a.id === "no-vulnerable-libraries");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-4 gap-[18px] max-lg:grid-cols-2">
        <MetricCard label="Transport" value={sec.https ? "HTTPS" : "Insecure"} valueColor={sec.https ? "var(--c-emerald)" : "var(--c-rose)"} className="justify-center" />
        <MetricCard label="Mixed content" value={sec.mixedContent.length || "None"} valueColor={sec.mixedContent.length ? "var(--c-rose)" : "var(--c-emerald)"} className="justify-center" />
        <MetricCard label="Insecure forms" value={sec.insecureForms ? "Yes" : "No"} valueColor={sec.insecureForms ? "var(--c-rose)" : "var(--c-emerald)"} className="justify-center" />
        <MetricCard label="Cookies" value={sec.cookies?.length || 0} className="justify-center" />
      </div>

      <div>
        <SectionHead icon={Icon.Lock} mb="mb-3.5">Security headers</SectionHead>
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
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
          <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 overflow-hidden">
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
        <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5" style={{ borderColor: "color-mix(in oklab, var(--c-rose) 30%, transparent)" }}>
          <div className="font-semibold text-c-rose mb-2.5 flex gap-2 items-center"><Icon.AlertTriangle /> Mixed content ({sec.mixedContent.length})</div>
          <div className="flex flex-col gap-1.5">{sec.mixedContent.map((u: string, i: number) => <code key={i} className="text-[11.5px] text-ink2 break-all">{u}</code>)}</div>
        </div>
      )}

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
    </div>
  );
}
