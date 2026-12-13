"use client";

import React, { useState } from "react";
import { Icon } from "@/lib/icons";
import { scoreColor } from "@/components/charts";
import { scoreToGrade } from "@/lib/scoring";
import { useTween } from "@/lib/useTween";

/** Tick a fix, watch the score move. A small honest demo of the report's checklist. */

type Fix = { id: string; title: string; impact: "High" | "Medium" | "Low"; pts: number; lang: string; code: string };

const BASE = 49;
const FIXES: Fix[] = [
  { id: "ai", title: "robots.txt blocks PerplexityBot", impact: "High", pts: 7, lang: "robots.txt", code: "User-agent: PerplexityBot\nAllow: /" },
  { id: "og", title: "No share image (og:image)", impact: "Medium", pts: 6, lang: "HTML", code: '<meta property="og:image" content="https://brightcrumb.example/og.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' },
  { id: "title", title: "Title gets cut off in search results", impact: "Medium", pts: 5, lang: "HTML", code: "<title>Brightcrumb Bakery | Sourdough & cakes</title>" },
  { id: "hsts", title: "No HSTS header", impact: "Medium", pts: 4, lang: "HTTP header", code: "Strict-Transport-Security: max-age=31536000; includeSubDomains" },
  { id: "canon", title: "Missing canonical link", impact: "Low", pts: 3, lang: "HTML", code: '<link rel="canonical" href="https://brightcrumb.example/">' },
];

const R = 54;
const C = 2 * Math.PI * R;

export function FixPlayground() {
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<string>(FIXES[0].id);
  const [copied, setCopied] = useState(false);

  const gain = FIXES.filter((f) => done.includes(f.id)).reduce((a, f) => a + f.pts, 0);
  const score = BASE + gain;
  const selected = FIXES.find((f) => f.id === open) ?? FIXES[0];
  const shown = useTween(score);
  const color = scoreColor(shown);

  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(selected.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  return (
    <div className="fp spot">
      <div className="fp-score" aria-live="polite">
        <div className="fp-ring">
          <svg viewBox="0 0 128 128" aria-hidden>
            <circle cx="64" cy="64" r={R} className="fp-track" />
            <circle cx="64" cy="64" r={R} className="fp-arc" style={{ stroke: color, strokeDasharray: C, strokeDashoffset: C * (1 - score / 100) }} />
          </svg>
          <div className="fp-ring-num">
            <b style={{ color }}>{shown}</b>
            <span>Grade {scoreToGrade(shown)}</span>
          </div>
        </div>
        <p className="fp-delta">
          {gain > 0 ? <><b>▲ {gain}</b> from {done.length} fix{done.length > 1 ? "es" : ""}</> : "Tick a fix to see the score move"}
        </p>
        {done.length > 0 && <button type="button" className="link-btn fp-reset" onClick={() => setDone([])}>Reset</button>}
      </div>

      <div className="fp-main">
        <ul className="fp-list">
          {FIXES.map((f) => {
            const on = done.includes(f.id);
            return (
              <li key={f.id} className={`fp-item${on ? " done" : ""}${open === f.id ? " open" : ""}`}>
                <button type="button" className="fp-check" aria-pressed={on} aria-label={`Mark "${f.title}" as ${on ? "not done" : "done"}`} onClick={() => toggle(f.id)}>
                  {on ? <Icon.SquareCheck /> : <Icon.Square />}
                </button>
                <button type="button" className="fp-row" onClick={() => setOpen(f.id)} aria-expanded={open === f.id}>
                  <span className="fp-title">{f.title}</span>
                  <span className={`fp-impact ${f.impact.toLowerCase()}`}>{f.impact}</span>
                  <span className="fp-pts">+{f.pts}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="fp-code">
          <div className="fp-code-head">
            <span>{selected.lang}</span>
            <button type="button" className="fp-copy" onClick={copy}>
              {copied ? <><Icon.Check /> Copied</> : <><Icon.Copy /> Copy</>}
            </button>
          </div>
          <pre><code>{selected.code}</code></pre>
        </div>
      </div>
    </div>
  );
}
