"use client";

import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { CountUp } from "@/components/motion";
import { ProvenancePill, scoreColor } from "@/components/charts";
import { QUESTIONS, fmtBytes, scoreToGrade, sharedOverall, type QuestionKey } from "@/lib/scoring";
import { useReport } from "@/components/report/context";
import { XRayStage } from "@/components/report/XRay";
import { FixCard } from "@/components/report/FixCard";
import { Panel } from "@/components/report/shared";
import { FIELD_METRICS, FieldMetric } from "@/components/report/widgets";

const EASE = [0.16, 1, 0.3, 1] as const;

function Delta({ now, before }: { now: number | null; before: number | null | undefined }) {
  if (now == null || before == null) return null;
  const d = now - before;
  if (d === 0) return <span className="delta flat">±0</span>;
  return <span className={`delta ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲" : "▼"} {Math.abs(d)}</span>;
}

function Tile({ children, i, className = "" }: { children: React.ReactNode; i: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 + i * 0.06, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function Overview() {
  const { data, v, host, favicon, q, overall, verdict, fixes, done, toggleDone, goTab, psiPending, live, prev, device } = useReport();
  const [activePin, setActivePin] = useState<number | null>(null);
  const [filter, setFilter] = useState<QuestionKey | "all">("all");
  const overallCmp = prev ? sharedOverall(q, prev.q) : null;

  const xray = v?.xray?.shot ? v.xray : null;
  const shot = xray?.shot || v?.screenshot || data.meta?.preview || null;
  const findings = useMemo(() => xray?.findings ?? [], [xray]);
  const pinOf = (id: string) => {
    const i = findings.findIndex((f) => f.id === id);
    return i >= 0 ? i : undefined;
  };

  const open = fixes.filter((f) => !done.includes(f.id));
  const top = open.slice(0, 5);
  const doneCount = fixes.length - open.length;
  const listed = filter === "all" ? fixes : fixes.filter((f) => f.section === filter);
  const scanning = !!live && (psiPending || live.status === "running");
  const meta = data.meta;

  return (
    <div className="bento">
      {/* ---------- Verdict ---------- */}
      <Tile i={0} className="col-span-5 max-[1100px]:col-span-12">
        <Panel className="verdict h-full" pad={false}>
          <div className="verdict-host">
            <img src={favicon} alt="" className="verdict-favicon" onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
            <span className="truncate">{host}</span>
            {live && live.status === "running" ? (
              <span className="live-dot">Live</span>
            ) : (
              <span className="ml-auto text-mute2">{device === "mobile" ? "Mobile" : "Desktop"} view</span>
            )}
          </div>
          <div className="flex items-end gap-4 mt-4">
            <div className="verdict-num" style={{ color: scoreColor(overall) }}>
              <CountUp value={overall} duration={1.1} />
            </div>
            <div className="pb-3 flex flex-col gap-1.5">
              <span className="verdict-grade" style={{ color: scoreColor(overall) }}>Grade {scoreToGrade(overall)}</span>
              <Delta now={overallCmp?.a ?? null} before={overallCmp?.b} />
            </div>
          </div>
          <p className="verdict-sub">{verdict}</p>
          {psiPending && <p className="provisional"><span className="pending-line" /> Provisional. Lighthouse is still running, so speed and trust scores are not in yet.</p>}
          <div className="meta-strip">
            {meta?.statusCode > 0 && <span className={`meta-chip ${meta.statusCode < 400 ? "ok" : "bad"}`}><Icon.Activity /> {meta.statusCode}</span>}
            {data.redirectChain?.length > 1 && <span className="meta-chip warn"><Icon.ArrowRight /> {data.redirectChain.length - 1} redirect{data.redirectChain.length > 2 ? "s" : ""}</span>}
            {meta?.httpVersion && <span className="meta-chip"><Icon.Wifi /> {meta.httpVersion}</span>}
            {meta?.responseTimeMs != null && <span className="meta-chip"><Icon.Clock /> {meta.responseTimeMs} ms</span>}
            {meta?.pageWeightBytes != null && <span className="meta-chip"><Icon.Database /> {fmtBytes(meta.pageWeightBytes)}</span>}
            {meta?.type === "url" && <span className={`meta-chip ${data.security?.https ? "ok" : "bad"}`}><Icon.Lock /> {data.security?.https ? "HTTPS" : "No HTTPS"}</span>}
            <span className={`meta-chip ${data.indexability?.indexable ? "ok" : "bad"}`}><Icon.Eye /> {data.indexability?.indexable ? "Indexable" : "Noindex"}</span>
          </div>
        </Panel>
      </Tile>

      {/* ---------- The five questions ---------- */}
      <div className="col-span-7 max-[1100px]:col-span-12 q-grid">
        {QUESTIONS.map((qq, i) => {
          const score = q[qq.key];
          const I = Icon[qq.icon];
          const n = fixes.filter((f) => f.section === qq.key && !done.includes(f.id));
          const high = n.filter((f) => f.impact === "high").length;
          const aiPending = qq.key === "ai" && !!data.aiReadiness?.pending;
          const waiting = score == null && ((psiPending && (qq.key === "fast" || qq.key === "trust")) || aiPending);
          return (
            <Tile i={i + 1} key={qq.key}>
              <button type="button" className="q-tile" onClick={() => goTab(qq.key)}>
                <span className="q-tile-top">
                  <span className="eyebrow flex items-center gap-1.5"><I /> {qq.short}</span>
                  <Icon.ArrowUpRight className="q-tile-go" />
                </span>
                <span className="q-tile-label">{qq.label}</span>
                <span className="q-tile-bottom">
                  {waiting ? (
                    <span className="q-tile-wait"><span className="pending-line" /> {qq.key === "ai" ? "Checking AI access" : "Waiting for Lighthouse"}</span>
                  ) : score == null ? (
                    <span className="q-tile-score text-mute2">—</span>
                  ) : (
                    <span className="q-tile-score" style={{ color: scoreColor(score) }}>
                      <CountUp value={score} />
                    </span>
                  )}
                  <span className="q-tile-meta">
                    <Delta now={score} before={prev?.q?.[qq.key]} />
                    {score != null && (n.length ? `${n.length} fix${n.length > 1 ? "es" : ""}${high ? ` · ${high} high` : ""}` : "Nothing to fix")}
                  </span>
                </span>
                <span className="q-tile-bar"><motion.i initial={{ width: "0%" }} animate={{ width: `${score ?? 0}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 }} style={{ background: score == null ? "transparent" : scoreColor(score) }} /></span>
              </button>
            </Tile>
          );
        })}
      </div>

      {/* ---------- X-Ray + Fix first ---------- */}
      {shot ? (
        <Tile i={5} className="col-span-8 max-[1100px]:col-span-12">
          <Panel pad={false} className="overflow-hidden h-full flex flex-col">
            <div className="panel-head">
              <div className="flex items-center gap-2 font-semibold text-[14px] text-ink">
                <Icon.ScanEye style={{ color: "var(--accent)" }} /> X-Ray
              </div>
              <span className="text-[12.5px] text-mute">
                {xray ? (findings.length ? `${findings.length} issue${findings.length > 1 ? "s" : ""} pinned where ${findings.length > 1 ? "they happen" : "it happens"}` : "Nothing to pin. Clean render.") : scanning ? "Scanning the render…" : "Rendered preview"}
              </span>
            </div>
            <XRayStage
              shot={shot}
              width={xray?.width}
              height={xray?.height}
              findings={findings}
              active={activePin}
              onActive={setActivePin}
              scanning={scanning && !xray}
              alt={`${host}, full page render`}
              className="flex-1"
              device={xray || v?.screenshot ? device : "desktop"}
              host={host}
            />
          </Panel>
        </Tile>
      ) : null}

      <Tile i={6} className={shot ? "col-span-4 max-[1100px]:col-span-12" : "col-span-12"}>
        <Panel className="h-full flex flex-col" pad={false}>
          <div className="panel-head">
            <div className="font-semibold text-[14px] text-ink">Fix these first</div>
            {fixes.length > 0 && <span className="text-[12px] text-mute font-mono">{doneCount}/{fixes.length} done</span>}
          </div>
          {fixes.length > 0 && (
            <div className="progress"><motion.i animate={{ width: `${(doneCount / fixes.length) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} /></div>
          )}
          <div className="p-3 flex flex-col gap-1.5 flex-1">
            {top.length ? (
              top.map((f) => {
                const pin = pinOf(f.id);
                return (
                  <FixCard
                    key={f.id}
                    fix={f}
                    pin={pin != null ? pin + 1 : undefined}
                    active={pin != null && activePin === pin}
                    onHover={(on) => pin != null && setActivePin(on ? pin : null)}
                    done={false}
                    onToggleDone={() => toggleDone(f.id)}
                    showSection
                    onGoSection={() => goTab(f.section)}
                  />
                );
              })
            ) : (
              <div className="flex items-center gap-2.5 text-c-emerald font-medium text-[14px] p-2">
                <Icon.CheckCircle /> {fixes.length ? "All fixes marked done. Re-scan to confirm." : psiPending ? "No on-page problems so far. Lighthouse findings are still coming in." : "No issues found."}
              </div>
            )}
            {open.length > top.length && (
              <a href="#checklist" className="fix-more mt-auto">
                {open.length - top.length} more in the checklist <Icon.ArrowRight />
              </a>
            )}
          </div>
        </Panel>
      </Tile>

      {/* ---------- Field data strip ---------- */}
      {v?.crux && (
        <Tile i={7} className="col-span-12">
          <Panel>
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
              <div className="font-semibold text-[14px] text-ink flex items-center gap-2"><Icon.Activity style={{ color: "var(--accent)" }} /> What real visitors feel</div>
              <span className="flex items-center gap-2 text-[12.5px] text-mute">28-day Chrome UX Report <ProvenancePill kind="field" /></span>
            </div>
            <div className="grid grid-cols-3 gap-3 max-md:grid-cols-1">
              {FIELD_METRICS.slice(0, 3).map((f) => <FieldMetric key={f.key} metric={v.crux![f.key]} title={f.title} mkey={f.m} />)}
            </div>
          </Panel>
        </Tile>
      )}

      {/* ---------- Full checklist ---------- */}
      {fixes.length > 0 && (
        <Tile i={8} className="col-span-12">
          <section id="checklist" className="scroll-mt-24">
            <div className="flex items-end justify-between gap-4 flex-wrap mb-3">
              <div>
                <div className="eyebrow mb-1.5">Checklist</div>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Every fix, ranked by impact</h2>
              </div>
              <div className="seg" role="tablist" aria-label="Filter fixes">
                <button role="tab" aria-selected={filter === "all"} className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All {fixes.length}</button>
                {QUESTIONS.map((qq) => {
                  const c = fixes.filter((f) => f.section === qq.key).length;
                  return c ? (
                    <button key={qq.key} role="tab" aria-selected={filter === qq.key} className={filter === qq.key ? "active" : ""} onClick={() => setFilter(qq.key)}>
                      {qq.short} {c}
                    </button>
                  ) : null;
                })}
              </div>
            </div>
            <div className="fix-list">
              {listed.map((f) => (
                <FixCard key={f.id} fix={f} done={done.includes(f.id)} onToggleDone={() => toggleDone(f.id)} showSection={filter === "all"} onGoSection={() => goTab(f.section)} />
              ))}
            </div>
          </section>
        </Tile>
      )}
    </div>
  );
}
