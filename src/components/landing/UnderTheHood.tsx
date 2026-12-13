"use client";

import React, { useEffect, useState } from "react";
import { Icon, SightlineMark } from "@/lib/icons";
import { QUESTIONS, type QuestionKey } from "@/lib/scoring";

/**
 * Source → Sightline → question schematic.
 * Hover or focus a source and its wires light up the exact questions it feeds.
 * With no interaction it cycles through the sources; reduced motion keeps it still.
 */

type Source = { id: string; name: string; by: string; does: string; href: string; feeds: QuestionKey[] };

const SOURCES: Source[] = [
  { id: "lh", name: "Lighthouse", by: "Google", does: "Lab scores for speed, accessibility and best practices, run on mobile and desktop.", href: "https://developer.chrome.com/docs/lighthouse", feeds: ["fast", "trust"] },
  { id: "crux", name: "Chrome UX Report", by: "Google", does: "28 days of real visitor data: LCP, INP and CLS as people actually felt them.", href: "https://developer.chrome.com/docs/crux", feeds: ["fast"] },
  { id: "w3c", name: "W3C Nu Validator", by: "W3C", does: "Checks your HTML against the standard, so broken markup does not confuse crawlers.", href: "https://validator.w3.org/nu/", feeds: ["find"] },
  { id: "schema", name: "schema.org", by: "Open vocabulary", does: "The structured-data vocabulary behind rich results and how AI matches entities.", href: "https://schema.org", feeds: ["click", "ai"] },
  { id: "og", name: "Open Graph", by: "ogp.me protocol", does: "The tags that decide how your links look when shared on social apps and chats.", href: "https://ogp.me", feeds: ["click"] },
  { id: "chromium", name: "Headless Chromium", by: "Chromium project", does: "Renders the page like a real browser, takes the screenshot and finds content that needs JavaScript.", href: "https://www.chromium.org", feeds: ["find", "ai"] },
];

// Layout is drawn in a 1000 x 420 box. Heights are 1:1 in px, widths stretch.
const H = 420;
const srcY = (i: number) => 35 + i * 70;
const outY = (i: number) => 42 + i * 84;
const HUB_Y = H / 2;

const srcPath = (i: number) => `M230 ${srcY(i)} C 330 ${srcY(i)}, 330 ${HUB_Y}, 430 ${HUB_Y}`;
const outPath = (i: number) => `M570 ${HUB_Y} C 670 ${HUB_Y}, 670 ${outY(i)}, 770 ${outY(i)}`;

export function UnderTheHood() {
  const [hover, setHover] = useState<string | null>(null);
  const [auto, setAuto] = useState(0);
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
    if (hover || !motion) return;
    const t = setInterval(() => setAuto((a) => (a + 1) % SOURCES.length), 2600);
    return () => clearInterval(t);
  }, [hover, motion]);

  const current = SOURCES.find((s) => s.id === hover) ?? SOURCES[auto];
  const feeds = new Set<QuestionKey>(current.feeds);

  return (
    <div className="uth">
      {/* Desktop schematic */}
      <div className="uth-diagram" aria-hidden={false}>
        <svg className="uth-wires" viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" aria-hidden>
          {SOURCES.map((s, i) => (
            <path key={s.id} d={srcPath(i)} className={`wire${s.id === current.id ? " on" : ""}`} vectorEffect="non-scaling-stroke" />
          ))}
          {QUESTIONS.map((q, i) => (
            <path key={q.key} d={outPath(i)} className={`wire${feeds.has(q.key) ? " on" : ""}`} vectorEffect="non-scaling-stroke" />
          ))}
          {motion && SOURCES.map((s, i) => s.id === current.id && (
            <circle key={`p-${s.id}`} r="4" className="packet"><animateMotion dur="1.5s" repeatCount="indefinite" path={srcPath(i)} /></circle>
          ))}
          {motion && QUESTIONS.map((q, i) => feeds.has(q.key) && (
            <circle key={`p-${q.key}`} r="4" className="packet"><animateMotion dur="1.5s" begin="0.75s" repeatCount="indefinite" path={outPath(i)} /></circle>
          ))}
        </svg>

        {SOURCES.map((s, i) => (
          <a
            key={s.id}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`uth-node src${s.id === current.id ? " on" : ""}`}
            style={{ top: srcY(i) - 28 }}
            onMouseEnter={() => setHover(s.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(s.id)}
            onBlur={() => setHover(null)}
          >
            <span className="uth-name">{s.name}</span>
            <span className="uth-by">{s.by}</span>
          </a>
        ))}

        <div className="uth-hub" data-on={hover || motion ? "1" : undefined}>
          <SightlineMark style={{ color: "var(--accent)", fontSize: 30 }} />
          <span className="uth-hub-title">Sightline</span>
          <span className="uth-hub-sub">scores + fixes</span>
        </div>

        {QUESTIONS.map((q, i) => {
          const I = Icon[q.icon];
          return (
            <div key={q.key} className={`uth-node out${feeds.has(q.key) ? " on" : ""}`} style={{ top: outY(i) - 32 }}>
              <span className="uth-out-ico"><I /></span>
              <span className="uth-out-text">
                <span className="uth-name">{q.label}</span>
                <span className="uth-by">{q.short}</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Caption for the active source */}
      <p className="uth-caption" aria-live="polite">
        <b>{current.name}</b>
        <span>{current.does}</span>
        <a href={current.href} target="_blank" rel="noopener noreferrer">Docs <Icon.ArrowUpRight /></a>
      </p>

      {/* Mobile fallback */}
      <ul className="uth-list">
        {SOURCES.map((s) => (
          <li key={s.id}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              <span className="uth-name">{s.name} <em>{s.by}</em></span>
              <span className="uth-does">{s.does}</span>
              <span className="uth-feeds">
                {s.feeds.map((f) => <span key={f} className="powered-chip">{QUESTIONS.find((q) => q.key === f)?.short}</span>)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
