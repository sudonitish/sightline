"use client";

import React, { useRef, useState } from "react";
import { Icon } from "@/lib/icons";
import { MetricBar, ProvenancePill, ratingOf, ratingColor, fmtMetric } from "@/components/charts";
import { MetricCard, SectionHead, EmptyState } from "@/components/ui";
import { Pending } from "@/components/report/shared";

/* Data widgets moved out of the old monolithic Report. */

export function SchemaValidator({ script }: { script: { raw: string; parsed: any[]; validation?: any[] } }) {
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

export function RenderW3C({ w3cData }: { w3cData: any }) {
  if (w3cData?.pending) return <Pending label="Validating against the W3C Nu checker…" />;
  if (!w3cData || w3cData.unavailable) return <div className="text-mute">W3C validator didn&apos;t respond{w3cData?.status ? ` (HTTP ${w3cData.status})` : ""}. Re-scan to try again.</div>;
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

export function Treemap({ audits }: { audits: any[] }) {
  const resourceAudit = audits.find((a) => a.id === "resource-summary");
  if (!resourceAudit?.details?.items) return <EmptyState icon={Icon.Layers} title="No resource breakdown" sub="Lighthouse did not return a resource summary for this page." />;

  // "total" is the sum; "third-party" cross-cuts the type rows (overlaps script/image/…),
  // so both must be excluded or the partition double-counts.
  const items = resourceAudit.details.items
    .map((it: any) => ({ label: it.resourceType, size: it.transferSize }))
    .filter((i: any) => i.size > 0 && i.label !== "total" && i.label !== "third-party")
    .sort((a: any, b: any) => b.size - a.size);
  const total = items.reduce((s: number, i: any) => s + i.size, 0) || 1;
  const colors = ["oklch(0.55 0.2 255)", "oklch(0.6 0.17 255)", "oklch(0.65 0.14 255)", "oklch(0.5 0.15 260)", "oklch(0.7 0.11 250)", "oklch(0.45 0.13 255)", "oklch(0.75 0.08 250)", "oklch(0.58 0.09 245)"];

  const getRects = (list: any[], x: number, y: number, w: number, h: number, t: number): any[] => {
    if (list.length === 0) return [];
    if (list.length === 1) return [{ ...list[0], x, y, width: w, height: h }];
    const item = list[0];
    const ratio = item.size / t;
    if (w > h) { const w1 = w * ratio; return [{ ...item, x, y, width: w1, height: h }, ...getRects(list.slice(1), x + w1, y, w - w1, h, t - item.size)]; }
    const h1 = h * ratio; return [{ ...item, x, y, width: w, height: h1 }, ...getRects(list.slice(1), x, y + h1, w, h - h1, t - item.size)];
  };
  // Lay out in a virtual 1000 x H box, then render as percentages so the map always fills its container.
  const H = items.length <= 2 ? 200 : items.length <= 4 ? 280 : 380;
  const rects = getRects(items, 0, 0, 1000, H, total);

  return (
    <div className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-5">
      <div className="flex justify-between items-start mb-5 flex-wrap gap-3">
        <SectionHead sub="Network payload by content type.">Resource treemap</SectionHead>
        <div className="text-right"><div className="text-ink font-extrabold text-[26px]" style={{ fontFamily: "var(--display)" }}>{(total / 1024).toFixed(1)} KB</div><div className="text-mute text-[12.5px]">Transferred</div></div>
      </div>
      <div className="treemap" style={{ height: H }} role="img" aria-label="Resource treemap by content type">
        {rects.map((r, i) => {
          const pct = (r.size / total) * 100;
          const wide = r.width > 90 && r.height > 44;
          return (
            <div
              key={i}
              className="treemap-cell"
              title={`${r.label}: ${(r.size / 1024).toFixed(1)} KB (${pct.toFixed(1)}%)`}
              style={{ left: `${r.x / 10}%`, top: `${(r.y / H) * 100}%`, width: `${r.width / 10}%`, height: `${(r.height / H) * 100}%`, background: colors[i % colors.length] }}
            >
              {wide && <b>{r.label}</b>}
              {wide && r.height > 62 && <span>{(r.size / 1024).toFixed(1)} KB · {pct.toFixed(1)}%</span>}
            </div>
          );
        })}
      </div>
      <div className="treemap-legend">
        {rects.map((r, i) => (
          <div key={i} className="item"><span className="sw" style={{ background: colors[i % colors.length] }} /><span className="text-ink2">{r.label}</span><span className="text-mute">{(r.size / 1024).toFixed(1)} KB</span></div>
        ))}
      </div>
    </div>
  );
}

export const FIELD_METRICS = [
  { key: "LARGEST_CONTENTFUL_PAINT_MS", m: "LCP", title: "Largest Contentful Paint" },
  { key: "INTERACTION_TO_NEXT_PAINT", m: "INP", title: "Interaction to Next Paint" },
  { key: "CUMULATIVE_LAYOUT_SHIFT_SCORE", m: "CLS", title: "Cumulative Layout Shift" },
  { key: "FIRST_CONTENTFUL_PAINT_MS", m: "FCP", title: "First Contentful Paint" },
  { key: "EXPERIMENTAL_TIME_TO_FIRST_BYTE", m: "TTFB", title: "Time to First Byte" },
];

export function FieldMetric({ metric, title, mkey }: { metric: any; title: string; mkey: string }) {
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

export function LabMetric({ title, mkey, value, display }: { title: string; mkey: string; value: number | null; display?: string | null }) {
  const r = ratingOf(mkey, value);
  return (
    <MetricCard label={<>{title} <ProvenancePill kind="lab" /></>} value={display || fmtMetric(mkey, value)} valueColor={ratingColor(r)} />
  );
}

export function LengthMeter({ count, ideal, max }: { count: number; ideal: number; max: number }) {
  const pct = Math.min(100, (count / max) * 100);
  const color = count === 0 ? "var(--c-rose)" : count <= ideal ? "var(--c-emerald)" : count <= max ? "var(--c-amber)" : "var(--c-rose)";
  return <div className="h-2 rounded-full bg-bg2 overflow-hidden mt-2.5"><i style={{ width: `${pct}%`, background: color }} /></div>;
}

export function MetaTable({ meta }: { meta: Record<string, string> }) {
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
