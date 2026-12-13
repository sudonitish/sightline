"use client";

import React, { useState } from "react";
import { Icon } from "@/lib/icons";

/* Shared report primitives: markdown, copy, severity lists, phone frame, pending states. */

export function MarkdownText({ text }: { text: string }) {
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

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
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

type Sev = "critical" | "high" | "medium" | "low" | "info" | "pass";
const SEV_ORDER: Sev[] = ["critical", "high", "medium", "low", "info", "pass"];
const SEV_LABEL: Record<Sev, string> = {
  critical: "Critical", high: "High priority", medium: "Medium", low: "Low", info: "Informative", pass: "Passed",
};
export const sevColor = (s: Sev) =>
  s === "critical" || s === "high" ? "var(--c-rose)" : s === "medium" ? "var(--c-amber)" : s === "low" || s === "info" ? "var(--c-cyan)" : "var(--c-emerald)";

export function auditSeverity(a: any): Sev {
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

export function SeverityList({ audits, searchable = true }: { audits: any[]; searchable?: boolean }) {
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

export function PhoneMockup({ title, children }: { title: string; children: React.ReactNode }) {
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

/** In-place loading state for data that is still streaming in. */
export function Pending({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`pending ${className}`} role="status" aria-live="polite">
      <span className="pending-line" />
      <span className="text-mute text-[13px] font-medium">{label}</span>
    </div>
  );
}

/** Card surface used across the report. */
export function Panel({ children, className = "", pad = true, style, id }: { children: React.ReactNode; className?: string; pad?: boolean; style?: React.CSSProperties; id?: string }) {
  return (
    <div id={id} className={`bg-card border border-line rounded-[var(--r-lg)] ${pad ? "p-5" : ""} ${className}`} style={style}>
      {children}
    </div>
  );
}

/** Section heading for the question sections: the question, then a one-line answer. */
export function QuestionHead({ eyebrow, title, answer, score }: { eyebrow: string; title: string; answer: React.ReactNode; score?: React.ReactNode }) {
  return (
    <div className="q-head">
      <div className="min-w-0">
        <div className="eyebrow mb-2">{eyebrow}</div>
        <h2 className="q-title">{title}</h2>
        <p className="q-answer">{answer}</p>
      </div>
      {score && <div className="shrink-0">{score}</div>}
    </div>
  );
}
