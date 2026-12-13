"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { STAGE_ORDER, type StageState } from "@/lib/useScan";
import type { StageId } from "@/types/report";

const fmt = (ms?: number) => (ms == null ? "" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/** Real stage-by-stage progress of a live scan, with timings. Collapses when finished. */
export function LiveRail({ stages, status, startedAt }: { stages: Record<StageId, StageState>; status: string; startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(true);
  const running = status === "running";

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  // Fold away a moment after the scan completes; the user can reopen it.
  useEffect(() => {
    if (status !== "done") return;
    const id = setTimeout(() => setOpen(false), 1600);
    return () => clearTimeout(id);
  }, [status]);

  const total = Math.max(0, (running ? now : Object.values(stages).reduce((m, s) => Math.max(m, (s.startedAt || 0) + (s.ms || 0)), startedAt)) - startedAt);
  const finished = STAGE_ORDER.filter((s) => ["done", "error", "skipped"].includes(stages[s.id]?.status)).length;

  return (
    <div className={`live-rail${running ? " is-running" : ""}`} aria-live="polite">
      <button type="button" className="live-rail-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {running ? <span className="live-dot">Scanning</span> : status === "error" ? <span className="text-c-rose font-semibold flex items-center gap-1.5"><Icon.XCircle /> Scan stopped</span> : <span className="text-c-emerald font-semibold flex items-center gap-1.5"><Icon.CheckCircle /> Scan complete</span>}
        <span className="live-rail-count">{finished}/{STAGE_ORDER.length} checks</span>
        <span className="font-mono text-mute text-[12px] ml-auto">{(total / 1000).toFixed(1)} s</span>
        <Icon.ChevronDown className="text-mute" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s" }} />
      </button>
      <div className="live-rail-bar">
        <motion.i animate={{ width: `${(finished / STAGE_ORDER.length) * 100}%` }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol
            className="live-stages"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            {STAGE_ORDER.map((s) => {
              const st = stages[s.id] || { status: "pending" };
              const elapsed = st.status === "running" && st.startedAt ? now - st.startedAt : st.ms;
              return (
                <li key={s.id} className={`live-stage ${st.status}`}>
                  <span className="live-stage-icon" aria-hidden>
                    {st.status === "done" ? <Icon.Check /> : st.status === "error" ? <Icon.X /> : st.status === "skipped" ? <span>–</span> : st.status === "running" ? <span className="spin" /> : <span className="dot" />}
                  </span>
                  <span className="min-w-0">
                    <span className="live-stage-label">{s.label}</span>
                    <span className="live-stage-detail">{st.status === "error" || st.status === "skipped" ? st.note || s.detail : st.note ? `${s.detail} · ${st.note}` : s.detail}</span>
                  </span>
                  <span className="live-stage-ms">{st.status === "pending" ? "" : fmt(elapsed)}</span>
                </li>
              );
            })}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}
