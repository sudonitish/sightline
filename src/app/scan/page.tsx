"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Report from "@/components/report/Report";
import { LiveRail } from "@/components/report/LiveRail";
import { Icon, Logo, SightlineMark } from "@/lib/icons";
import { useScan, type ScanInput } from "@/lib/useScan";
import { previousScanOf, saveScan, takeHtml, type ScanMeta } from "@/lib/scanStore";
import { hostOf, type TabId } from "@/lib/scoring";
import type { ReportData } from "@/types/report";

type Params = { url: string | null; mode: string | null; nonce: string };

/**
 * Reads the query once per scan and freezes it. When the scan finishes we swap the
 * address to /report/<id> with history.replaceState; Next syncs useSearchParams to
 * that URL, so the live view must not depend on the current query after start.
 */
function ScanView() {
  const params = useSearchParams();
  const current: Params = { url: params.get("url"), mode: params.get("mode"), nonce: params.get("t") || "" };
  const [frozen, setFrozen] = useState<Params>(current);
  const isScanUrl = !!(current.url || current.mode);
  if (isScanUrl && (current.url !== frozen.url || current.mode !== frozen.mode || current.nonce !== frozen.nonce)) {
    setFrozen(current); // a new scan was requested (e.g. re-scan) — adopt it
  }
  return <ScanRun key={`${frozen.mode}|${frozen.url}|${frozen.nonce}`} {...frozen} />;
}

function ScanRun({ url, mode }: Params) {
  const router = useRouter();

  // Pasted HTML is handed over via sessionStorage (too large for a URL).
  const [html] = useState<string | null>(() => (typeof window !== "undefined" && mode === "html" ? takeHtml() : null));
  const input: ScanInput | null = useMemo(
    () => (mode === "html" ? (html ? { type: "html", htmlContent: html } : null) : url ? { type: "url", url } : null),
    [mode, html, url]
  );

  const { data, stages, status, error, ready, startedAt } = useScan(input);
  const [tab, setTab] = useState<TabId>("overview");
  const [scan, setScan] = useState<ScanMeta | null>(null);
  const [prev, setPrev] = useState<ScanMeta | null>(null);
  const saved = useRef(false);

  // On completion: persist, then swap the address to the permanent report URL
  // without remounting, so the finished report stays exactly where it is.
  useEffect(() => {
    if (status !== "done" || !ready || saved.current) return;
    saved.current = true;
    saveScan(data as ReportData)
      .then(async (meta) => {
        setScan(meta);
        setPrev(await previousScanOf(meta));
        window.history.replaceState(null, "", `/report/${meta.id}`);
      })
      .catch(() => {});
  }, [status, ready, data]);

  const target = mode === "html" ? "pasted HTML" : hostOf(url || "") || url || "";
  const rescan = () => {
    if (mode === "html") return router.push("/");
    router.push(`/scan?url=${encodeURIComponent(url || "")}&t=${Date.now()}`);
  };

  if (!input) {
    return (
      <Centered>
        <h1 className="boot-title">Nothing to scan</h1>
        <p className="text-mute">{mode === "html" ? "The pasted HTML was lost on reload. Paste it again." : "Add a URL to start."}</p>
        <Link href="/" className="btn-primary mt-6">Back to Sightline</Link>
      </Centered>
    );
  }

  if (status === "error" && !ready) {
    return (
      <Centered>
        <span className="boot-mark error"><Icon.XCircle /></span>
        <h1 className="boot-title">We couldn&apos;t load {target}</h1>
        <p className="text-mute max-w-[520px] text-center">{error}</p>
        <div className="flex gap-2 mt-6">
          <button className="btn-primary" onClick={rescan}><Icon.Refresh /> Try again</button>
          <Link href="/" className="btn-outline">New scan</Link>
        </div>
      </Centered>
    );
  }

  if (!ready) {
    return (
      <Centered>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="w-full max-w-[560px] flex flex-col items-center">
          <span className="boot-mark"><SightlineMark /></span>
          <div className="eyebrow mb-2">Inspecting</div>
          <h1 className="boot-title">{target}</h1>
          <p className="text-mute text-center mb-7">Loading it the way Googlebot does. The report builds itself as each check finishes.</p>
          <div className="w-full"><LiveRail stages={stages} status={status} startedAt={startedAt} /></div>
        </motion.div>
      </Centered>
    );
  }

  return (
    <Report
      data={data as ReportData}
      tab={tab}
      onTab={setTab}
      live={{ stages, status, startedAt }}
      scan={scan}
      prev={prev}
      onRescan={rescan}
    />
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="boot">
      <Link href="/" className="boot-logo" aria-label="Sightline home"><Logo size={22} /></Link>
      {children}
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense fallback={null}>
      <ScanView />
    </Suspense>
  );
}
