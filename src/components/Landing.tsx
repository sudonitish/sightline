"use client";

import React from "react";
import { motion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { ScoreRing } from "@/components/charts";
import ThemeToggle from "@/components/ThemeToggle";
import { Stagger, staggerItem } from "@/components/motion";
import { Button } from "@/components/ui";

const FEATURES = [
  { icon: "Activity", span: 6, title: "Field data alongside lab scores", desc: "Real LCP, INP and CLS from the Chrome UX Report alongside Lighthouse lab metrics — each tagged Field or Lab so you never confuse a synthetic score with what visitors actually feel." },
  { icon: "Globe", span: 6, title: "Every on-page signal surfaced", desc: "Title & meta pixel-width, full heading outline, host-aware link inventory, image-alt audit with the offending markup, canonical, hreflang and the complete meta table — nothing hidden behind a summary." },
  { icon: "Shield", span: 4, title: "Security headers, graded", desc: "All eight response headers with the risk each one mitigates, plus mixed-content, insecure-form and cookie-flag checks." },
  { icon: "Layers", span: 4, title: "Structured-data validator", desc: "Drill JSON-LD as a tree, see each block scored for rich-result eligibility with the exact missing properties." },
  { icon: "Share", span: 4, title: "Real share previews", desc: "Pixel-accurate Google, Facebook, X and iMessage cards rendered from the page's own Open Graph and Twitter tags." },
];


export default function Landing({
  url,
  setUrl,
  mode,
  setMode,
  htmlContent,
  setHtmlContent,
  onAnalyze,
  error,
}: {
  url: string;
  setUrl: (v: string) => void;
  mode: "url" | "html";
  setMode: (v: "url" | "html") => void;
  htmlContent: string;
  setHtmlContent: (v: string) => void;
  onAnalyze: (e?: React.FormEvent) => void;
  error: string | null;
}) {
  return (
    <>
      {/* TOP NAV */}
      <header
        className="sticky top-0 z-50 border-b border-line"
        style={{ background: "color-mix(in oklab, var(--bg) 92%, transparent)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
      >
        <div className="max-w-[1280px] mx-auto px-7 py-3.5 flex items-center justify-between gap-8">
          <a href="#" className="logo">
            <span className="logo-mark"><Icon.Zap /></span> Atlas
          </a>
          <nav className="hidden sm:flex items-center gap-7">
            <a href="#features" className="text-[14px] font-medium text-ink2 hover:text-accent transition-colors">Audits</a>
            <a href="#preview" className="text-[14px] font-medium text-ink2 hover:text-accent transition-colors">Report</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="py-[96px] pb-[72px] text-center max-sm:py-16 max-sm:pb-[56px]">
          <div className="landing-container">
            <motion.div
              className="max-w-[820px] mx-auto"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 className="font-[family-name:var(--display)] text-[clamp(42px,7vw,80px)] font-extrabold tracking-[-0.035em] leading-[1.03] mb-5 text-ink">
                See your page through
                <br />
                <span className="text-accent">Google&apos;s eyes.</span>
              </h1>
              <p className="text-[17px] text-mute leading-[1.6] max-w-[560px] mx-auto mb-9 font-medium">
                Lighthouse, CrUX field data, W3C HTML conformance and JSON-LD inspection — one URL, one report, prioritised fixes with citations to the spec.
              </p>

              <div className="seg" style={{ margin: "0 auto 14px" }}>
                <button className={mode === "url" ? "active" : ""} onClick={() => setMode("url")}>Scan a URL</button>
                <button className={mode === "html" ? "active" : ""} onClick={() => setMode("html")}>Paste HTML</button>
              </div>

              {mode === "url" ? (
                <form onSubmit={onAnalyze} style={{ maxWidth: 560, margin: "0 auto" }}>
                  <div className="hero-search">
                    <span className="material-symbols-rounded" style={{ color: "var(--mute)", flexShrink: 0 }}>language</span>
                    <input
                      id="atlas-url"
                      type="url"
                      placeholder="your-domain.com"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      autoComplete="url"
                      aria-label="Website URL"
                    />
                    <button type="submit" className="hs-btn" disabled={!url.trim()}>
                      Analyse
                      <span className="material-symbols-rounded">arrow_forward</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={onAnalyze} className="flex flex-col gap-3 max-w-[560px] mx-auto">
                  <textarea
                    className="html-input"
                    placeholder={"<!DOCTYPE html>\n<html>…paste a full page's source here…</html>"}
                    value={htmlContent}
                    onChange={(e) => setHtmlContent(e.target.value)}
                    aria-label="HTML to analyse"
                  />
                  <Button type="submit" disabled={!htmlContent.trim()} icon="arrow_forward" className="self-center">Analyse HTML</Button>
                </form>
              )}

              <div className="flex items-center justify-center gap-5 flex-wrap text-[13px] text-mute font-medium mt-5">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-c-emerald" style={{ boxShadow: "0 0 0 3px rgba(16,185,129,0.18)" }} />
                  No sign-up required
                </span>
                <span className="text-line2">·</span>
                <span>Typical scan in ~30 s</span>
                <span className="text-line2">·</span>
                <span>Open source</span>
              </div>

              {error && (
                <div className="mt-5 mx-auto max-w-[560px] text-poor font-semibold text-[13.5px]">
                  {error}
                </div>
              )}
            </motion.div>
          </div>

          {/* Preview frame */}
          <div className="landing-container">
            <motion.div
              className="relative max-w-[1040px] mx-auto mt-14 px-2"
              id="preview"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="bg-card border border-line rounded-[18px] shadow-sh4 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-line font-mono text-[12px] text-mute">
                  <span className="flex gap-1.5">
                    <i style={{ background: "#ff5f57" }} className="w-[11px] h-[11px] rounded-full inline-block" />
                    <i style={{ background: "#febc2e" }} className="w-[11px] h-[11px] rounded-full inline-block" />
                    <i style={{ background: "#28c840" }} className="w-[11px] h-[11px] rounded-full inline-block" />
                  </span>
                  <span className="flex-1 text-center">atlas.app / report / techcorp.com</span>
                  <span className="opacity-50">scanned just now</span>
                </div>
                <HeroReport />
              </div>

              <div
                className="absolute bg-card border border-line rounded-[14px] p-3 px-4 shadow-sh3 text-[13px] flex items-center gap-3 z-[2] font-medium max-md:hidden"
                style={{ top: "42%", left: "-3%" }}
              >
                <span className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center flex-shrink-0 text-accent-ink" style={{ background: "var(--accent)" }}>
                  <Icon.Activity />
                </span>
                <div>
                  <b className="block font-bold text-[15px] text-ink">1.2 s</b>
                  <span className="block text-[11.5px] text-mute font-medium">LCP · field data</span>
                </div>
              </div>
              <div
                className="absolute bg-card border border-line rounded-[14px] p-3 px-4 shadow-sh3 text-[13px] flex items-center gap-3 z-[2] font-medium max-md:hidden"
                style={{ bottom: "12%", right: "-2%" }}
              >
                <span className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center flex-shrink-0 text-accent-ink" style={{ background: "var(--accent)" }}>
                  <Icon.Shield />
                </span>
                <div>
                  <b className="block font-bold text-[15px] text-ink">0 errors</b>
                  <span className="block text-[11.5px] text-mute font-medium">W3C HTML valid</span>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* TRUSTED SOURCES */}
        <section className="l-press">
          <div className="l-press-label">Built on the tools engineers already trust</div>
          <div className="landing-container">
            <div className="l-press-row">
              <span className="brand-name">Lighthouse</span>
              <span className="brand-name alt">CrUX</span>
              <span className="brand-name">PageSpeed</span>
              <span className="brand-name alt">W3C</span>
              <span className="brand-name">Schema.org</span>
              <span className="brand-name alt">OpenGraph</span>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="py-[96px] border-t border-line max-sm:py-[64px]" id="features">
          <div className="landing-container">
            <div className="text-center max-w-[600px] mx-auto mb-16">
              <p className="text-[11.5px] font-semibold tracking-[0.1em] uppercase text-accent mb-4">What&apos;s inside</p>
              <h2 className="font-[family-name:var(--display)] text-[clamp(30px,4vw,48px)] font-bold tracking-[-0.028em] leading-[1.06] mb-4 text-ink">
                Every signal. One unified report.
              </h2>
              <p className="text-[16px] text-mute leading-[1.6] font-medium">
                Each audit is a dedicated, deep view — not a single number on a dashboard. Every finding links back to the spec.
              </p>
            </div>

            {/* Row 1 — two wide cards */}
            <Stagger className="flex flex-col gap-4">
              <motion.div variants={staggerItem} className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
                {FEATURES.slice(0, 2).map((f, i) => {
                  const I = Icon[f.icon as keyof typeof Icon];
                  return (
                    <div key={i} className="bg-card border border-line rounded-[18px] p-7 flex flex-col gap-3">
                      <span className="l-feature-icon mb-1"><I /></span>
                      <h3 className="font-[family-name:var(--display)] text-[19px] font-bold tracking-[-0.02em] leading-[1.2] text-ink">{f.title}</h3>
                      <p className="text-[14px] leading-[1.7] font-medium" style={{ color: "var(--mute)" }}>{f.desc}</p>
                    </div>
                  );
                })}
              </motion.div>

              <motion.div variants={staggerItem} className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
                {FEATURES.slice(2).map((f, i) => {
                  const I = Icon[f.icon as keyof typeof Icon];
                  return (
                    <div key={i} className="bg-card border border-line rounded-[18px] p-6 flex flex-col gap-3">
                      <span className="l-feature-icon mb-1"><I /></span>
                      <h3 className="font-[family-name:var(--display)] text-[16px] font-bold tracking-[-0.018em] leading-[1.2] text-ink">{f.title}</h3>
                      <p className="text-[13px] leading-[1.65] font-medium" style={{ color: "var(--mute)" }}>{f.desc}</p>
                    </div>
                  );
                })}
              </motion.div>
            </Stagger>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-line mt-0" style={{ background: "var(--bg-2)" }}>
          <div className="landing-container">
            <div className="py-12 flex items-start justify-between gap-12 flex-wrap">
              <div className="flex flex-col gap-3 max-w-[280px]">
                <a href="#" className="logo">
                  <span className="logo-mark"><Icon.Zap /></span> Atlas
                </a>
                <p className="text-[13px] text-mute font-medium leading-[1.6]">
                  Full-stack SEO, performance and security diagnostics — one URL, one report.
                </p>
              </div>
              <div className="flex gap-12 flex-wrap">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.1em] uppercase text-mute mb-4">Audits</div>
                  <div className="flex flex-col gap-2.5">
                    <a href="#features" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Performance</a>
                    <a href="#features" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">SEO &amp; On-page</a>
                    <a href="#features" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Security Headers</a>
                    <a href="#features" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Structured Data</a>
                    <a href="#features" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Social Previews</a>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold tracking-[0.1em] uppercase text-mute mb-4">Product</div>
                  <div className="flex flex-col gap-2.5">
                    <a href="#preview" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Sample report</a>
                    <a href="#" className="text-[13.5px] font-medium text-ink2 hover:text-accent transition-colors">Open source</a>
                  </div>
                </div>
              </div>
            </div>
            <div className="py-5 flex justify-between flex-wrap gap-3 text-[12px] text-mute font-medium border-t border-line">
              <div>© 2026 Atlas</div>
              <div>Powered by Lighthouse · CrUX · W3C · Schema.org</div>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}

// Mini report mockup inside the hero browser frame
function HeroReport() {
  const cards = [
    { label: "Performance", v: 92, c: "var(--c-emerald)" },
    { label: "SEO", v: 100, c: "var(--c-emerald)" },
    { label: "Accessibility", v: 88, c: "var(--c-amber)" },
    { label: "Security", v: 96, c: "var(--c-emerald)" },
  ];
  const cwv = [
    { m: "LCP", v: "1.2 s", g: 0.86, n: 0.1, p: 0.04 },
    { m: "INP", v: "94 ms", g: 0.92, n: 0.06, p: 0.02 },
    { m: "CLS", v: "0.01", g: 0.97, n: 0.02, p: 0.01 },
  ];
  return (
    <div style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <ScoreRing value={94} size={64} stroke={6} />
          <div>
            <div style={{ fontFamily: "var(--display)", fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em" }}>techcorp.com</div>
            <div style={{ fontSize: 12, color: "var(--mute)", fontWeight: 500 }}>Grade A · strong across the board</div>
          </div>
        </div>
        <span className="chip pos dot">Indexable</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
        {cards.map((s) => (
          <div key={s.label} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "12px 14px", background: "var(--card)" }}>
            <div style={{ fontSize: 11, color: "var(--mute)", fontWeight: 600, marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 26, fontWeight: 800, letterSpacing: "-0.03em", color: s.c }}>{s.v}</div>
            <div style={{ height: 4, borderRadius: 99, background: "var(--bg-2)", marginTop: 8, overflow: "hidden" }}>
              <div style={{ width: `${s.v}%`, height: "100%", background: s.c, borderRadius: 99 }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 14, background: "var(--card)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600 }}>Core Web Vitals</div>
          <span className="chip" style={{ fontSize: 10, background: "var(--t-emerald)", color: "var(--c-emerald)", border: "none" }}>Field · passing</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {cwv.map((m) => (
            <div key={m.m} style={{ display: "grid", gridTemplateColumns: "44px 1fr 56px", alignItems: "center", gap: 12 }}>
              <span className="mono" style={{ fontSize: 11.5, color: "var(--mute)", fontWeight: 600 }}>{m.m}</span>
              <div style={{ display: "flex", height: 8, borderRadius: 99, overflow: "hidden" }}>
                <div style={{ width: `${m.g * 100}%`, background: "var(--c-emerald)" }} />
                <div style={{ width: `${m.n * 100}%`, background: "var(--c-amber)" }} />
                <div style={{ width: `${m.p * 100}%`, background: "var(--c-rose)" }} />
              </div>
              <span className="mono" style={{ fontSize: 12, fontWeight: 700, textAlign: "right" }}>{m.v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
