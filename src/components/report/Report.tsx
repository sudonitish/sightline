"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Icon, Logo, type IconName } from "@/lib/icons";
import { scoreColor } from "@/components/charts";
import ThemeToggle from "@/components/ThemeToggle";
import { CommandPalette, type Command } from "@/components/CommandPalette";
import {
  QUESTIONS, deriveFixes, deviceResult, hostOf, overallScore, questionScores, tidyError, verdictFor, type TabId,
} from "@/lib/scoring";
import { readDone, writeDone, type ScanMeta } from "@/lib/scanStore";
import type { Device, ReportData, StageId } from "@/types/report";
import type { StageState } from "@/lib/useScan";
import { ReportContext, type ReportCtx } from "@/components/report/context";
import { Overview } from "@/components/report/Overview";
import { FindSection, ClickSection, AiSection, FastSection, TrustSection } from "@/components/report/Sections";
import { LiveRail } from "@/components/report/LiveRail";

const NAV: { id: TabId; label: string; icon: IconName }[] = [
  { id: "overview", label: "Verdict", icon: "Home" },
  ...QUESTIONS.map((q) => ({ id: q.key as TabId, label: q.label, icon: q.icon })),
];

const SECTION: Record<Exclude<TabId, "overview">, () => React.ReactElement> = {
  find: FindSection,
  ai: AiSection,
  click: ClickSection,
  fast: FastSection,
  trust: TrustSection,
};

export interface ReportProps {
  data: ReportData;
  tab: TabId;
  onTab: (t: TabId) => void;
  live?: { stages: Record<StageId, StageState>; status: string; startedAt: number };
  scan?: ScanMeta | null;
  prev?: ScanMeta | null;
  onRescan?: () => void;
}

export default function Report({ data, tab, onTab, live, scan, prev, onRescan }: ReportProps) {
  const [device, setDevice] = useState<Device>("mobile");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [printedAt, setPrintedAt] = useState("");
  const router = useRouter();

  const host = data.meta?.host || hostOf(data.meta?.targetUrl || "") || "Pasted HTML";
  const favicon = data.seo?.favicon || `https://s2.googleusercontent.com/s2/favicons?domain=${host}&sz=64`;
  const psiPending = !!data.psiResults?.pending && !data.psiResults?.[device];
  const v = deviceResult(data, device);
  const psiAny = !!(data.psiResults?.mobile || data.psiResults?.desktop);

  const q = useMemo(() => questionScores(data, v), [data, v]);
  const overall = overallScore(q);
  const verdict = verdictFor(q);
  const fixes = useMemo(() => deriveFixes(data, v), [data, v]);

  const [done, setDone] = useState<string[]>([]);
  const isFreshScan = !!live;
  useEffect(() => {
    // A fresh scan is the source of truth: ticks from earlier scans are cleared so a
    // fix that is still broken is not shown as done. Saved reports keep their ticks.
    if (isFreshScan) {
      writeDone(host, []);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDone([]);
    } else {
      setDone(readDone(host));
    }
  }, [host, isFreshScan]);
  const toggleDone = useCallback(
    (id: string) =>
      setDone((d) => {
        const next = d.includes(id) ? d.filter((x) => x !== id) : [...d, id];
        writeDone(host, next);
        return next;
      }),
    [host]
  );

  const goTab = useCallback(
    (t: TabId, anchor?: string) => {
      onTab(t);
      setSidebarOpen(false);
      requestAnimationFrame(() => {
        if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
        else window.scrollTo({ top: 0 });
      });
    },
    [onTab]
  );

  // Export renders every section, then prints.
  useEffect(() => {
    const before = () => {
      setPrintedAt(new Date().toLocaleString());
      setPrinting(true);
    };
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const exportPdf = () => {
    setPrintedAt(new Date().toLocaleString());
    setPrinting(true);
    setTimeout(() => window.print(), 350);
  };
  const copyJson = () => {
    navigator.clipboard?.writeText(JSON.stringify(data, null, 2)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };

  const ctx: ReportCtx = { data, v, device, host, favicon, q, overall, verdict, fixes, done, toggleDone, goTab, psiPending, live, prev };

  const commands: Command[] = useMemo(() => {
    const list: Command[] = NAV.map((n) => ({ id: `tab-${n.id}`, label: n.label, group: "Go to", icon: n.icon, hint: QUESTIONS.find((x) => x.key === n.id)?.short, run: () => goTab(n.id) }));
    fixes.forEach((f) =>
      list.push({ id: `fix-${f.id}`, label: f.title, group: "Fixes", icon: f.impact === "high" ? "AlertTriangle" : "ChevronRight", hint: QUESTIONS.find((x) => x.key === f.section)?.short, run: () => goTab(f.section, `fix-${f.id}`) })
    );
    if (onRescan) list.push({ id: "rescan", label: `Re-scan ${host}`, group: "Actions", icon: "Refresh", run: onRescan });
    list.push(
      { id: "device", label: `Switch to ${device === "mobile" ? "desktop" : "mobile"} results`, group: "Actions", icon: device === "mobile" ? "Monitor" : "Smartphone", run: () => setDevice(device === "mobile" ? "desktop" : "mobile") },
      { id: "export", label: "Export PDF report", group: "Actions", icon: "Download", run: exportPdf },
      { id: "json", label: "Copy raw JSON", group: "Actions", icon: "Copy", run: copyJson },
      { id: "new", label: "New scan", group: "Actions", icon: "Plus", run: () => router.push("/") },
      { id: "history", label: "Scan history", group: "Actions", icon: "History", run: () => router.push("/history") }
    );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixes, device, host, onRescan, goTab, router]);

  const navScore = (id: TabId) => (id === "overview" ? overall : q[id]);
  const sections: TabId[] = printing ? ["overview", "find", "click", "ai", "fast", "trust"] : [tab];

  return (
    <ReportContext.Provider value={ctx}>
      <div className="app">
        {/* ---------- Sidebar ---------- */}
        <aside className={`sidebar${sidebarOpen ? " open" : ""}`} aria-label="Report sections">
          <div className="sidebar-head">
            <Link href="/" aria-label="Sightline home"><Logo size={22} /></Link>
            <button className="icon-btn sidebar-close" style={{ width: 30, height: 30 }} onClick={() => setSidebarOpen(false)} aria-label="Close menu"><Icon.X /></button>
          </div>
          <nav className="px-3 flex flex-col gap-0.5 flex-1 overflow-y-auto">
            <div className="nav-label">Report</div>
            {NAV.map((n, i) => {
              const I = Icon[n.icon];
              const s = navScore(n.id);
              const waiting = s == null && psiPending && (n.id === "fast" || n.id === "trust");
              return (
                <button key={n.id} className={`nav-item${tab === n.id ? " active" : ""}`} onClick={() => goTab(n.id)} aria-current={tab === n.id ? "page" : undefined}>
                  <I />
                  <span className="truncate">{i === 0 ? n.label : QUESTIONS[i - 1].short}</span>
                  {waiting ? <span className="nav-wait" aria-label="Waiting for Lighthouse" /> : s != null ? <span className="nav-score" style={{ color: scoreColor(s) }}>{s}</span> : null}
                </button>
              );
            })}
            <div className="nav-label mt-5">Workspace</div>
            <Link href="/" className="nav-item"><Icon.Plus /><span>New scan</span></Link>
            <Link href="/history" className="nav-item"><Icon.History /><span>History</span></Link>
            <button className="nav-item" onClick={() => setCmdOpen(true)}><Icon.Command /><span>Commands</span><kbd className="ml-auto">⌘K</kbd></button>
          </nav>
          <div className="sidebar-user">
            <img src={favicon} alt="" className="sidebar-user-avatar" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
            <div className="sidebar-user-meta min-w-0">
              <b>{host}</b>
              <span>{live && live.status === "running" ? "Scanning now" : scan ? new Date(scan.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Latest scan"}</span>
            </div>
          </div>
        </aside>
        <div className={`sidebar-backdrop${sidebarOpen ? " open" : ""}`} onClick={() => setSidebarOpen(false)} />

        {/* ---------- Main ---------- */}
        <div className="main">
          <header className="topbar">
            <button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Icon.Menu /></button>
            <div className="breadcrumb">
              <span className="crumb">{host}</span>
              <span className="sep">/</span>
              <span className="here">{tab === "overview" ? "Verdict" : QUESTIONS.find((x) => x.key === tab)?.short}</span>
            </div>
            <div className="ml-auto flex gap-1.5 items-center">
              {(psiAny || psiPending) && (
                <div className="toggle-group" role="group" aria-label="Device">
                  <button className={device === "mobile" ? "active" : ""} onClick={() => setDevice("mobile")} aria-pressed={device === "mobile"}><Icon.Smartphone /> <span className="max-sm:hidden">Mobile</span></button>
                  <button className={device === "desktop" ? "active" : ""} onClick={() => setDevice("desktop")} aria-pressed={device === "desktop"}><Icon.Monitor /> <span className="max-sm:hidden">Desktop</span></button>
                </div>
              )}
              <button className="kbd-btn max-md:hidden" onClick={() => setCmdOpen(true)} aria-label="Open command palette"><Icon.Search /> Search <kbd>⌘K</kbd></button>
              <ThemeToggle />
              <button className="icon-btn copy-btn" title={copied ? "Copied" : "Copy raw JSON"} aria-label="Copy raw JSON" onClick={copyJson}>{copied ? <Icon.Check /> : <Icon.Copy />}</button>
              {onRescan && <button className="icon-btn" title="Re-scan" aria-label="Re-scan" onClick={onRescan} disabled={live?.status === "running"}><Icon.Refresh /></button>}
              <button className="btn-outline" onClick={exportPdf} disabled={live?.status === "running"}><Icon.Download /> <span className="max-sm:hidden">Export</span></button>
            </div>
          </header>

          <div className="page">
            {live && <LiveRail stages={live.stages} status={live.status} startedAt={live.startedAt} />}
            {data.meta?.type === "html" && (
              <div className="notice"><Icon.Code /> Analysing pasted HTML. Speed, Core Web Vitals, security headers and redirects need a live URL.</div>
            )}
            {!psiPending && data.psiResults?.failed && data.meta?.type === "url" && (
              <div className="notice warn"><Icon.AlertTriangle /> {tidyError(data.psiResults.errorMsg, "Lighthouse did not return results.")} On-page checks are still complete.</div>
            )}

            {printing && (
              <div className="print-cover">
                <Logo size={28} />
                <h1>{host}</h1>
                <p>{data.meta?.finalUrl} · {scan ? new Date(scan.createdAt).toLocaleString() : printedAt}</p>
              </div>
            )}

            {printing ? (
              sections.map((t) => {
                const S = t === "overview" ? Overview : SECTION[t];
                return (
                  <div key={t} className="print-section">
                    <S />
                  </div>
                );
              })
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                  {tab === "overview" ? <Overview /> : React.createElement(SECTION[tab])}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>
      <CommandPalette commands={commands} open={cmdOpen} setOpen={setCmdOpen} />
    </ReportContext.Provider>
  );
}
