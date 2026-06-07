"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Landing from "@/components/Landing";
import Report from "@/components/Report";

const LOADING_STEPS = [
  "Booting headless Chromium…",
  "Loading the page & capturing screenshots…",
  "Reading the DOM, meta, links & structured data…",
  "Running Lighthouse on mobile and desktop…",
  "Pulling Core Web Vitals field data…",
  "Validating HTML against the W3C Nu checker…",
  "Compiling your report…",
];

function SkeletonReport({ url }: { url: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((p) => (p < LOADING_STEPS.length - 1 ? p + 1 : p)), 2600);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="p-5 pb-4 flex items-center justify-between">
          <span className="logo"><span className="logo-mark"><span className="material-symbols-rounded" style={{ fontSize: 15, color: "white", fontVariationSettings: '"FILL" 1, "wght" 600' }}>bolt</span></span> Atlas</span>
        </div>
        <div className="mx-4 mb-4 p-2.5 flex items-center gap-3 bg-bg2 border border-line rounded-xl">
          <span className="skeleton w-[26px] h-[26px] rounded-lg shrink-0" />
          <div className="skeleton h-3 flex-1 rounded" />
        </div>
        <div className="px-3.5 flex flex-col gap-2">
          {Array.from({ length: 7 }).map((_, i) => <div key={i} className="skeleton h-[34px] rounded-[10px]" />)}
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          <div className="skeleton h-4 w-[220px] rounded" />
          <div className="ml-auto"><div className="skeleton h-[34px] w-[180px] rounded-[10px]" /></div>
        </div>
        <div className="px-6 pt-6 flex items-end gap-6">
          <div className="flex-1">
            <div className="skeleton h-3 w-[90px] rounded mb-2.5" />
            <div className="skeleton h-[30px] w-[260px] rounded" />
          </div>
        </div>
        <div className="page">
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-5 bg-card border border-line rounded-[var(--r-lg)] shadow-sh1 p-7 min-h-[280px] flex flex-col gap-6">
              <div className="skeleton h-3.5 w-[120px] rounded" />
              <div className="skeleton h-20 w-[180px] rounded" />
              <div className="skeleton h-3.5 w-4/5 rounded" />
              <div className="flex gap-2 flex-wrap">
                {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-[26px] w-20 rounded-full" />)}
              </div>
            </div>
            <div className="col-span-7 grid grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[132px] rounded-[14px]" />)}
            </div>
            <div className="skeleton col-span-7 h-[220px] rounded-[14px]" />
            <div className="skeleton col-span-5 h-[220px] rounded-[14px]" />
          </div>
        </div>
      </div>
      <div className="fixed bottom-7 left-0 right-0 flex justify-center z-[80] pointer-events-none">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card border border-line rounded-[var(--r-lg)] shadow-sh4 px-4 py-3 flex items-center gap-3"
        >
          <md-circular-progress suppressHydrationWarning indeterminate aria-label="Loading" style={{ "--md-circular-progress-size": "26px" } as React.CSSProperties} />
          <div>
            <motion.div key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-semibold text-[13.5px] text-ink">{LOADING_STEPS[step]}</motion.div>
            <div className="font-mono text-[11px] text-mute">{url}</div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function Page() {
  const [appState, setAppState] = useState<"landing" | "loading" | "dashboard">("landing");
  const [mode, setMode] = useState<"url" | "html">("url");
  const [url, setUrl] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    let body: any;
    if (mode === "html") {
      if (!htmlContent.trim()) { setError("Paste some HTML to analyse."); return; }
      body = { type: "html", htmlContent };
    } else {
      const target = url.trim();
      if (!target) { setError("Enter a URL to analyse."); return; }
      body = { type: "url", url: target };
    }

    setAppState("loading");
    setError(null);
    setData(null);

    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const text = await res.text();
      let json: any;
      try { json = JSON.parse(text); } catch { throw new Error("The analysis engine returned an unexpected response."); }
      if (!res.ok) throw new Error(json.error || "Analysis failed.");
      setData(json);
      setAppState("dashboard");
    } catch (err: any) {
      setError(err.message);
      setAppState("landing");
    }
  };

  if (appState === "loading") return <SkeletonReport url={mode === "html" ? "Pasted HTML" : url} />;
  if (appState === "dashboard" && data) return <Report data={data} onNewScan={() => setAppState("landing")} />;

  return (
    <Landing
      url={url}
      setUrl={setUrl}
      mode={mode}
      setMode={setMode}
      htmlContent={htmlContent}
      setHtmlContent={setHtmlContent}
      onAnalyze={runAnalysis}
      error={error}
    />
  );
}
