"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/lib/icons";
import { scoreColor } from "@/components/charts";
import { QUESTIONS, type QuestionKey } from "@/lib/scoring";
import { useTween } from "@/lib/useTween";

/**
 * The five questions as a live explorer: pick a question on the left, see the
 * kind of evidence Sightline shows for it on the right. Cycles by itself until
 * you touch it; reduced motion keeps it still.
 */

const SCORE: Record<QuestionKey, number> = { find: 93, click: 56, ai: 70, fast: 98, trust: 60 };
const ANSWER: Record<QuestionKey, string> = {
  find: "Yes. Google can crawl and index this page, with one small fix.",
  click: "Less likely than it could be: the title gets truncated and shared links have no image.",
  ai: "Partly. robots.txt blocks PerplexityBot, so that assistant cannot cite you.",
  fast: "Yes. Real visitors see the main content in about two seconds.",
  trust: "Not safely. The page is served over plain HTTP.",
};

const CYCLE_MS = 6000;

function Evidence({ k }: { k: QuestionKey }) {
  if (k === "find")
    return (
      <ul className="mini-checks">
        <li className="ok"><Icon.CheckCircle /> Indexable, no noindex</li>
        <li className="ok"><Icon.CheckCircle /> robots.txt allows this URL</li>
        <li className="warn"><Icon.AlertTriangle /> No canonical link</li>
        <li className="ok"><Icon.CheckCircle /> 1 sitemap in robots.txt</li>
        <li className="warn"><Icon.AlertTriangle /> One skipped heading level</li>
        <li className="ok"><Icon.CheckCircle /> Content is in the raw HTML</li>
      </ul>
    );
  if (k === "click")
    return (
      <div className="mini-serp">
        <span className="mini-serp-url">brightcrumb.example › menu</span>
        <span className="mini-serp-title">Country sourdough, baked before sunrise | Brightcru…</span>
        <span className="mini-serp-desc">48-hour ferment, crackling crust. Order by 9pm for next-morning pickup.</span>
        <span className="mini-meter"><i style={{ width: "92%" }} /></span>
        <span className="mini-meter-label">Title 67 chars · 612px · truncated</span>
      </div>
    );
  if (k === "ai")
    return (
      <div className="mini-headers">
        {([["OAI-SearchBot", true], ["ChatGPT-User", true], ["Claude-SearchBot", true], ["PerplexityBot", false], ["Content without JavaScript", true], ["Organization markup", true], ["sameAs links", false], ["llms.txt", false]] as [string, boolean][]).map(([h, ok]) => (
          <span key={h} className={ok ? "ok" : "bad"}>{ok ? <Icon.Check /> : <Icon.X />}{h}</span>
        ))}
      </div>
    );
  if (k === "fast")
    return (
      <div className="mini-cwv">
        {[
          { m: "LCP", v: "2.1 s", g: 78, n: 15 },
          { m: "INP", v: "180 ms", g: 84, n: 11 },
          { m: "CLS", v: "0.04", g: 91, n: 6 },
        ].map((r) => (
          <div key={r.m} className="mini-cwv-row">
            <span>{r.m}</span>
            <span className="mini-dist"><i style={{ width: `${r.g}%`, background: "var(--c-emerald)" }} /><i style={{ width: `${r.n}%`, background: "var(--c-amber)" }} /><i style={{ flex: 1, background: "var(--c-rose)" }} /></span>
            <b>{r.v}</b>
          </div>
        ))}
      </div>
    );
  return (
    <div className="mini-headers">
      {([["HTTPS", false], ["Strict-Transport-Security", false], ["Content-Security-Policy", false], ["X-Content-Type-Options", true], ["Referrer-Policy", true], ["X-Frame-Options", true], ["Alt text on images", false], ["Landmarks", true]] as [string, boolean][]).map(([h, ok]) => (
        <span key={h} className={ok ? "ok" : "bad"}>{ok ? <Icon.Check /> : <Icon.X />}{h}</span>
      ))}
    </div>
  );
}

export function QuestionExplorer() {
  const [i, setI] = useState(0);
  const [touched, setTouched] = useState(false);
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: no-preference)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMotion(mq.matches);
    const on = () => setMotion(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (touched || !motion) return;
    const t = setTimeout(() => setI((x) => (x + 1) % QUESTIONS.length), CYCLE_MS);
    return () => clearTimeout(t);
  }, [i, touched, motion]);

  const q = QUESTIONS[i];
  const I = Icon[q.icon];
  const score = SCORE[q.key];
  const shown = useTween(score);
  const playing = !touched && motion;

  return (
    <div className="qx">
      <div className="qx-list" role="tablist" aria-label="The five questions" aria-orientation="vertical">
        {QUESTIONS.map((x, n) => (
          <button
            key={x.key}
            role="tab"
            id={`qx-tab-${x.key}`}
            aria-selected={n === i}
            aria-controls="qx-panel"
            className={`qx-tab spot${n === i ? " on" : ""}`}
            onClick={() => { setI(n); setTouched(true); }}
          >
            <span className="qx-num">{String(n + 1).padStart(2, "0")}</span>
            <span className="qx-tab-text">
              <span className="qx-tab-label">{x.label}</span>
              <span className="qx-tab-short">{x.short}</span>
            </span>
            {n === i && playing && <i key={`${i}-${touched}`} className="qx-progress" style={{ animationDuration: `${CYCLE_MS}ms` }} />}
          </button>
        ))}
      </div>

      <div className="qx-panel spot" id="qx-panel" role="tabpanel" aria-labelledby={`qx-tab-${q.key}`} onMouseEnter={() => setTouched(true)}>
        <div className="qx-panel-head">
          <span className="qx-panel-ico"><I /></span>
          <div className="qx-panel-title">
            <span className="eyebrow">{q.short}</span>
            <h3>{q.label}</h3>
          </div>
          <span className="qx-score" style={{ color: scoreColor(shown) }}>{shown}</span>
        </div>
        <p className="qx-answer" key={q.key}>{ANSWER[q.key]}</p>
        <div className="qx-evidence" key={`e-${q.key}`}>
          <Evidence k={q.key} />
        </div>
        <Link href={`/report/sample/${q.key}`} className="qx-link">
          See this in the sample report <Icon.ArrowRight />
        </Link>
      </div>
    </div>
  );
}
