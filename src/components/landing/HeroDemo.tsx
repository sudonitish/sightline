"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { CountUp } from "@/components/motion";

const EASE = [0.16, 1, 0.3, 1] as const;
const CYCLE = 9000;

const STAGES = ["Load the page", "Read on-page signals", "Check robots.txt", "AI readiness", "Validate HTML", "Lighthouse · mobile", "Lighthouse · desktop"];
const QS = [
  { label: "Can Google find it?", v: 96, c: "var(--c-emerald)" },
  { label: "Will people click?", v: 64, c: "var(--c-amber)" },
  { label: "Can AI read it?", v: 58, c: "var(--c-amber)" },
  { label: "Is it fast?", v: 88, c: "var(--c-amber)" },
  { label: "Safe for everyone?", v: 71, c: "var(--c-amber)" },
];
const PINS = [
  { x: 12, y: 13, c: "var(--c-amber)" },
  { x: 62, y: 38, c: "var(--c-rose)" },
  { x: 20, y: 70, c: "var(--c-amber)" },
];

/**
 * The landing's product shot: a looping rendition of a live scan. The page wireframe
 * gets swept by the scanline, checks tick off, pins drop on issues, scores count up.
 */
export function HeroDemo() {
  const reduce = useReducedMotion();
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setCycle((c) => c + 1), CYCLE);
    return () => clearInterval(id);
  }, [reduce]);

  const t = (s: number) => (reduce ? { duration: 0 } : { delay: s, duration: 0.45, ease: EASE });

  return (
    <div className="demo" aria-label="Animated preview of a Sightline scan" role="img">
      <div className="demo-chrome">
        <span className="demo-dots"><i /><i /><i /></span>
        <span className="demo-url">sightline / scan / brightcrumb.example</span>
        <span className="live-dot">Live</span>
      </div>

      <div className="demo-body" key={cycle}>
        {/* The page being inspected */}
        <div className="demo-page">
          <div className="wf">
            <div className="wf-nav"><i className="w-16" /><span><i /><i /><i /></span></div>
            <div className="wf-hero">
              <i className="w-[70%] h-4" />
              <i className="w-[52%] h-4" />
              <i className="w-[38%] h-2.5 mt-2 opacity-60" />
              <span className="wf-btn" />
            </div>
            <div className="wf-img" />
            <div className="wf-cols"><i /><i /><i /></div>
            <div className="wf-lines"><i /><i className="w-[80%]" /><i className="w-[65%]" /></div>
          </div>
          {!reduce && <div className="demo-scan" />}
          {PINS.map((p, i) => (
            <motion.span
              key={i}
              className="demo-pin"
              style={{ left: `${p.x}%`, top: `${p.y}%`, background: p.c }}
              initial={reduce ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reduce ? { duration: 0 } : { delay: 3.4 + i * 0.18, type: "spring", stiffness: 300, damping: 16 }}
            >
              {i + 1}
            </motion.span>
          ))}
        </div>

        {/* The report assembling */}
        <div className="demo-side">
          <ol className="demo-stages">
            {STAGES.map((s, i) => (
              <motion.li key={s} initial={reduce ? false : { opacity: 0.35 }} animate={{ opacity: 1 }} transition={t(0.5 + i * 0.5)}>
                <motion.span
                  className="demo-tick"
                  initial={reduce ? false : { background: "var(--bg-2)", color: "transparent" }}
                  animate={{ background: "var(--accent)", color: "var(--accent-ink)" }}
                  transition={t(0.5 + i * 0.5)}
                >
                  <Icon.Check />
                </motion.span>
                {s}
              </motion.li>
            ))}
          </ol>
          <div className="demo-qs">
            {QS.map((q, i) => (
              <motion.div key={q.label} className="demo-q" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t(3.6 + i * 0.12)}>
                <span>{q.label}</span>
                <b style={{ color: q.c }}>{reduce ? q.v : <DelayedCount value={q.v} delay={3700 + i * 120} />}</b>
              </motion.div>
            ))}
          </div>
          <motion.div className="demo-fix" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t(4.6)}>
            <span className="demo-fix-pin">2</span>
            <span className="min-w-0">
              <b>No share image (og:image)</b>
              <code>&lt;meta property=&quot;og:image&quot; content=&quot;…/og.png&quot;&gt;</code>
            </span>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

function DelayedCount({ value, delay }: { value: number; delay: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return <CountUp value={v} duration={0.9} />;
}
