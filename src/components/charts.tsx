"use client";

import React, { useId, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { CountUp } from "@/components/motion";

export const scoreColor = (s: number) =>
  s >= 90 ? "var(--c-emerald)" : s >= 50 ? "var(--c-amber)" : "var(--c-rose)";

// ---- Circular score ring (0-100) — sweeps + counts up on view ----
export function ScoreRing({
  value,
  size = 116,
  stroke = 9,
  count = true,
}: {
  value: number;
  size?: number;
  stroke?: number;
  count?: boolean;
}) {
  const v = Math.max(0, Math.min(100, value || 0));
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const offset = c - (v / 100) * c;
  const color = scoreColor(v);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const animate = reduce || inView;
  return (
    <div ref={ref} style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-2)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: animate ? offset : c }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "var(--display)",
          fontSize: size * 0.3,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          color: "var(--ink)",
        }}
      >
        {count ? <CountUp value={v} duration={1.1} /> : v}
      </div>
    </div>
  );
}

// ---- Half-circle gradient gauge ----
export function Gauge({
  value,
  max = 100,
  size = 220,
  label,
}: {
  value: number;
  max?: number;
  size?: number;
  label?: string;
}) {
  const r = size / 2 - 22;
  const cx = size / 2;
  const cy = size / 2 + 12;
  const start = Math.PI;
  const end = 2 * Math.PI;
  const pct = Math.max(0, Math.min(1, value / max));
  const a = start + (end - start) * pct;
  const x1 = cx + Math.cos(start) * r;
  const y1 = cy + Math.sin(start) * r;
  const x2 = cx + Math.cos(end) * r;
  const y2 = cy + Math.sin(end) * r;
  const xv = cx + Math.cos(a) * r;
  const yv = cy + Math.sin(a) * r;
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size / 2 + 40} viewBox={`0 0 ${size} ${size / 2 + 40}`}>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--brand)" />
          <stop offset="100%" stopColor="var(--brand-2)" />
        </linearGradient>
      </defs>
      <path d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`} fill="none" stroke="var(--bg-2)" strokeWidth="16" strokeLinecap="round" />
      <path
        d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${xv} ${yv}`}
        fill="none"
        stroke={`url(#g-${id})`}
        strokeWidth="16"
        strokeLinecap="round"
        style={{ transition: "all 1s cubic-bezier(.16,1,.3,1)" }}
      />
      <text x={cx} y={cy - 4} textAnchor="middle" fontFamily="var(--display)" fontSize="48" fontWeight="700" fill="var(--ink)" style={{ letterSpacing: "-0.02em" }}>
        {value}
      </text>
      {label && (
        <text x={cx} y={cy + 22} textAnchor="middle" fontFamily="var(--mono)" fontSize="11" fill="var(--mute)" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>
          {label}
        </text>
      )}
    </svg>
  );
}

function smoothPath(pts: number[][]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

// ---- Sparkline ----
export function Sparkline({
  values,
  width = 120,
  height = 36,
  color = "var(--brand)",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  const id = useId().replace(/:/g, "");
  if (!values?.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * width,
    height - ((v - min) / span) * (height - 4) - 2,
  ]);
  const path = smoothPath(pts);
  const area = path + ` L ${width} ${height} L 0 ${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ---- Mini area chart (hero preview) ----
export function MiniArea({
  values,
  width = 420,
  height = 150,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  if (!values?.length) return null;
  const padT = 10;
  const padB = 18;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerH = height - padT - padB;
  const xAt = (i: number) => (i / (values.length - 1)) * width;
  const yAt = (v: number) => padT + innerH - ((v - min) / span) * innerH;
  const pts = values.map((v, i) => [xAt(i), yAt(v)]);
  const path = smoothPath(pts);
  const area = path + ` L ${width} ${height - padB} L 0 ${height - padB} Z`;
  return (
    <svg
      width="100%"
      viewBox={`0 0 ${width} ${height}`}
      onMouseMove={(e) => {
        const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        setHover(Math.max(0, Math.min(values.length - 1, Math.round(ratio * (values.length - 1)))));
      }}
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={`ma-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`ml-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--c-indigo)" />
          <stop offset="100%" stopColor="var(--c-violet)" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#ma-${id})`} />
      <path d={path} fill="none" stroke={`url(#ml-${id})`} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      {hover !== null && (
        <>
          <line x1={xAt(hover)} x2={xAt(hover)} y1={padT} y2={height - padB} stroke="var(--ink)" strokeWidth="1" opacity="0.18" strokeDasharray="3 3" />
          <circle cx={xAt(hover)} cy={yAt(values[hover])} r="4.5" fill="var(--card)" stroke="var(--brand)" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

/* ================================================================== */
/*  Core Web Vitals helpers + distribution bar                         */
/* ================================================================== */

// [good-max, poor-min] thresholds per metric (ms unless noted).
export const CWV_THRESHOLDS: Record<string, { good: number; poor: number; unit: "ms" | "s" | "score" }> = {
  LCP: { good: 2500, poor: 4000, unit: "ms" },
  INP: { good: 200, poor: 500, unit: "ms" },
  CLS: { good: 0.1, poor: 0.25, unit: "score" },
  FCP: { good: 1800, poor: 3000, unit: "ms" },
  TBT: { good: 200, poor: 600, unit: "ms" },
  TTI: { good: 3800, poor: 7300, unit: "ms" },
  SI: { good: 3400, poor: 5800, unit: "ms" },
  TTFB: { good: 800, poor: 1800, unit: "ms" },
};

export type Rating = "good" | "ni" | "poor";
export const ratingOf = (metric: string, value: number | null | undefined): Rating | null => {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const t = CWV_THRESHOLDS[metric];
  if (!t) return null;
  return value <= t.good ? "good" : value <= t.poor ? "ni" : "poor";
};
export const ratingColor = (r: Rating | null) =>
  r === "good" ? "var(--c-emerald)" : r === "ni" ? "var(--c-amber)" : r === "poor" ? "var(--c-rose)" : "var(--mute)";

export const fmtMetric = (metric: string, value: number | null | undefined): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const t = CWV_THRESHOLDS[metric];
  if (metric === "CLS") return value.toFixed(3);
  if (t?.unit === "ms") return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`;
  return String(Math.round(value));
};

// "Field" / "Lab" provenance pill.
export function ProvenancePill({ kind }: { kind: "field" | "lab" }) {
  const field = kind === "field";
  return (
    <span
      className="chip"
      style={{
        background: field ? "var(--t-emerald)" : "var(--t-cyan)",
        color: field ? "var(--c-emerald)" : "var(--c-cyan)",
        border: "none",
        fontSize: 10.5,
        padding: "2px 8px",
      }}
      title={field ? "Field data — from real Chrome users (CrUX)" : "Lab data — Lighthouse synthetic test"}
    >
      {field ? "Field" : "Lab"}
    </span>
  );
}

// Three-segment good / needs-improvement / poor distribution bar with a percentile marker.
export function MetricBar({
  distributions,
  pct,
}: {
  distributions?: { proportion: number }[];
  pct?: number; // 0-1 position of p75 marker
}) {
  const d = distributions && distributions.length === 3 ? distributions : null;
  return (
    <div className="metric-dist" style={{ position: "relative" }}>
      <div style={{ width: `${(d ? d[0].proportion : 0) * 100}%`, background: "var(--c-emerald)" }} />
      <div style={{ width: `${(d ? d[1].proportion : 0) * 100}%`, background: "var(--c-amber)" }} />
      <div style={{ width: `${(d ? d[2].proportion : 0) * 100}%`, background: "var(--c-rose)" }} />
      {pct !== undefined && (
        <span
          style={{
            position: "absolute",
            top: -3,
            left: `calc(${Math.max(0, Math.min(1, pct)) * 100}% - 1px)`,
            width: 2,
            height: 14,
            background: "var(--ink)",
            borderRadius: 2,
          }}
        />
      )}
    </div>
  );
}

/* ---- Horizontal labelled bars (heading/link distribution, byte breakdown) ---- */
export function Bars({
  data,
  formatter,
}: {
  data: { label: string; value: number; color?: string }[];
  formatter?: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value)) * 1.04;
  const fmtV = formatter || ((v: number) => String(v));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {data.map((d, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(72px,130px) 1fr 64px", alignItems: "center", gap: 14, fontSize: 13 }}>
          <span style={{ color: "var(--ink-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 500 }}>{d.label}</span>
          <div style={{ height: 10, background: "var(--bg-2)", borderRadius: 99, overflow: "hidden" }}>
            <motion.div
              initial={{ width: "0%" }}
              whileInView={{ width: `${(d.value / max) * 100}%` }}
              viewport={{ once: true, margin: "-6% 0px" }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: i * 0.04 }}
              style={{ height: "100%", background: d.color || "var(--accent)", borderRadius: 99 }}
            />
          </div>
          <span className="mono" style={{ textAlign: "right", color: "var(--mute)", fontVariantNumeric: "tabular-nums", fontWeight: 500 }}>{fmtV(d.value)}</span>
        </div>
      ))}
    </div>
  );
}

/* ---- Donut ---- */
export function Donut({
  data,
  size = 180,
  thickness = 20,
  center,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  center?: React.ReactNode;
}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = size / 2 - thickness / 2;
  const c = 2 * Math.PI * r;
  const gap = 2;
  // Precompute cumulative offsets without mutating across the render.
  const segments = data.map((d, i) => {
    const startValue = data.slice(0, i).reduce((s, x) => s + x.value, 0);
    return { color: d.color, len: Math.max(0, (d.value / total) * c - gap), off: -(startValue / total) * c };
  });
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-2)" strokeWidth={thickness} />
        {segments.map((seg, i) => (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={seg.color} strokeWidth={thickness} strokeDasharray={`${seg.len} ${c - seg.len}`} strokeDashoffset={seg.off} strokeLinecap="round" style={{ transition: "stroke-dasharray .5s ease" }} />
        ))}
      </svg>
      {center && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>{center}</div>
      )}
    </div>
  );
}
