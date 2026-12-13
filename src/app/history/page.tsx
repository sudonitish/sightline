"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Icon, Logo } from "@/lib/icons";
import ThemeToggle from "@/components/ThemeToggle";
import { scoreColor } from "@/components/charts";
import { deleteScan, listScans, type ScanMeta } from "@/lib/scanStore";
import { QUESTIONS, sharedOverall } from "@/lib/scoring";

function Trend({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const w = 120, h = 32, max = 100;
  const step = w / (points.length - 1);
  const d = points.map((p, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)},${(h - (p / max) * h).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-label={`Overall score trend: ${points.join(", ")}`} role="img">
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={w} cy={h - (last / max) * h} r="3" fill="var(--accent)" />
    </svg>
  );
}

const fmtDate = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function HistoryPage() {
  const [scans, setScans] = useState<ScanMeta[] | null>(null);
  const router = useRouter();

  useEffect(() => {
    listScans().then(setScans);
  }, []);

  const groups = useMemo(() => {
    const m = new Map<string, ScanMeta[]>();
    for (const s of scans || []) m.set(s.host, [...(m.get(s.host) || []), s]);
    return [...m.entries()];
  }, [scans]);

  const remove = async (id: string) => {
    await deleteScan(id);
    setScans((s) => (s || []).filter((x) => x.id !== id));
  };

  return (
    <div className="min-h-screen">
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Sightline home"><Logo size={22} /></Link>
          <div className="flex items-center gap-2">
            <Link href="/" className="btn-primary sm"><Icon.Plus /> New scan</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-[980px] mx-auto px-6 py-12">
        <div className="eyebrow mb-2">History</div>
        <h1 className="text-[34px] font-semibold tracking-[-0.03em] text-ink mb-2">Your scans</h1>
        <p className="text-mute mb-10">Saved in this browser only. Re-scan a site to see what changed since last time.</p>

        {scans === null ? (
          <div className="pending"><span className="pending-line" /></div>
        ) : !scans.length ? (
          <div className="empty-hero">
            <Icon.History />
            <b>No scans yet</b>
            <span>Run your first scan and it will show up here.</span>
            <Link href="/" className="btn-primary mt-4">Scan a page</Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map(([host, list], gi) => {
              const latest = list[0];
              return (
                <motion.section
                  key={host}
                  className="history-group"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: gi * 0.05, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div className="history-head">
                    <img src={`https://s2.googleusercontent.com/s2/favicons?domain=${host}&sz=64`} alt="" className="verdict-favicon" />
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">{host}</div>
                      <div className="text-[12.5px] text-mute">{list.length} scan{list.length > 1 ? "s" : ""} · last {fmtDate(latest.createdAt)}</div>
                    </div>
                    <div className="ml-auto flex items-center gap-4">
                      <Trend points={[...list].reverse().map((s) => s.overall)} />
                      {latest.type === "url" && (
                        <button type="button" onClick={() => router.push(`/scan?url=${encodeURIComponent(latest.url)}&t=${Date.now()}`)} className="btn-outline sm"><Icon.Refresh /> Re-scan</button>
                      )}
                    </div>
                  </div>
                  <ol className="history-list">
                    {list.map((s, i) => {
                      const before = list[i + 1];
                      const cmp = before ? sharedOverall(s.q, before.q) : null;
                      const delta = cmp ? cmp.a - cmp.b : null;
                      const fixed = before ? before.fixIds.filter((x) => !s.fixIds.includes(x)).length : 0;
                      const added = before ? s.fixIds.filter((x) => !before.fixIds.includes(x)).length : 0;
                      return (
                        <li key={s.id} className="history-row">
                          <Link href={`/report/${s.id}`} className="history-link">
                            <span className="history-score" style={{ color: scoreColor(s.overall) }}>{s.overall}</span>
                            <span className="min-w-0">
                              <span className="block text-[13.5px] text-ink font-medium truncate">{s.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
                              <span className="block text-[12px] text-mute">{fmtDate(s.createdAt)}</span>
                            </span>
                            <span className="history-qs">
                              {QUESTIONS.map((q) => {
                                const v = s.q[q.key];
                                return (
                                  <span key={q.key} title={q.label} className="history-q">
                                    <span className="text-mute2">{q.short.split(" ")[0]}</span>
                                    <b style={{ color: v == null ? "var(--mute-2)" : scoreColor(v) }}>{v ?? "—"}</b>
                                  </span>
                                );
                              })}
                            </span>
                            <span className="history-diff">
                              {delta != null && <span className={`delta ${delta > 0 ? "up" : delta < 0 ? "down" : "flat"}`}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "±"}{Math.abs(delta)}</span>}
                              {before && (fixed || added) ? <span className="text-[11.5px] text-mute">{fixed ? `${fixed} fixed` : ""}{fixed && added ? " · " : ""}{added ? `${added} new` : ""}</span> : null}
                            </span>
                          </Link>
                          <button className="icon-btn" aria-label={`Delete scan from ${fmtDate(s.createdAt)}`} onClick={() => remove(s.id)}><Icon.Trash /></button>
                        </li>
                      );
                    })}
                  </ol>
                </motion.section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
