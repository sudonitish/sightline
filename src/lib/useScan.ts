"use client";

import { useEffect, useRef, useState } from "react";
import type { ReportData, ScanEvent, StageId, StageStatus } from "@/types/report";

export interface StageState {
  status: StageStatus;
  ms?: number;
  note?: string;
  startedAt?: number;
}

export const STAGE_ORDER: { id: StageId; label: string; detail: string }[] = [
  { id: "browser", label: "Load the page", detail: "Headless Chromium, as Googlebot renders it" },
  { id: "onpage", label: "Read on-page signals", detail: "Meta, headings, links, images, schema, headers" },
  { id: "robots", label: "Check robots.txt", detail: "Crawl permission and sitemaps" },
  { id: "ai", label: "AI readiness", detail: "AI crawler access, llms.txt, no-JS content, entity signals" },
  { id: "w3c", label: "Validate HTML", detail: "W3C Nu checker" },
  { id: "lighthouse:mobile", label: "Lighthouse · mobile", detail: "Lab metrics, audits, located issues, CrUX field data" },
  { id: "lighthouse:desktop", label: "Lighthouse · desktop", detail: "Same audits on a desktop profile" },
];

// Late-arriving fields start as explicit "pending" so the report can show
// in-place loading states rather than "not available".
const INITIAL: Partial<ReportData> = {
  psiResults: { failed: false, pending: true, mobile: null, desktop: null },
  robotsTxt: { fetched: false, allowed: null, sitemaps: [], pending: true },
  w3cData: { pending: true },
  aiReadiness: { pending: true } as ReportData["aiReadiness"],
};

export type ScanInput = { type: "url"; url: string } | { type: "html"; htmlContent: string };

export function useScan(input: ScanInput | null) {
  const [data, setData] = useState<Partial<ReportData>>(INITIAL);
  const [stages, setStages] = useState<Record<StageId, StageState>>(
    () => Object.fromEntries(STAGE_ORDER.map((s) => [s.id, { status: "pending" }])) as Record<StageId, StageState>
  );
  const [status, setStatus] = useState<"idle" | "running" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const started = useRef<number>(0);
  const key = input ? JSON.stringify(input) : "";

  useEffect(() => {
    if (!input) return;
    const ctrl = new AbortController();
    started.current = Date.now();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("running");
    setError(null);

    const apply = (e: ScanEvent) => {
      if (e.t === "stage") {
        setStages((s) => ({ ...s, [e.id]: { ...s[e.id], status: e.status, ms: e.ms, note: e.note, startedAt: e.status === "running" ? Date.now() : s[e.id]?.startedAt } }));
      } else if (e.t === "patch") {
        setData((d) => ({ ...d, ...e.data }));
      } else if (e.t === "error") {
        setError(e.message);
        setStatus("error");
      } else if (e.t === "done") {
        setStatus((s) => (s === "error" ? s : "done"));
      }
    };

    (async () => {
      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || `Scan failed (HTTP ${res.status}).`);
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (line) apply(JSON.parse(line));
          }
        }
        setStatus((s) => (s === "running" ? "done" : s));
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setStatus("error");
      }
    })();

    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = !!data.meta; // on-page payload has landed → report can render
  return { data, stages, status, error, ready, startedAt: started.current };
}
