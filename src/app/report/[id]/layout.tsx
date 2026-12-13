"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Report from "@/components/report/Report";
import { Logo } from "@/lib/icons";
import { getScan, previousScanOf, type ScanMeta } from "@/lib/scanStore";
import { isTab, type TabId } from "@/lib/scoring";
import type { ReportData } from "@/types/report";

type Loaded = { data: ReportData; meta: ScanMeta | null; prev: ScanMeta | null };

// Survives client navigations between reports, so going back is instant.
const cache = new Map<string, Loaded>();

async function load(id: string): Promise<Loaded | null> {
  if (cache.has(id)) return cache.get(id)!;
  let out: Loaded | null = null;
  if (id === "sample") {
    const res = await fetch("/samples/sample.json");
    if (res.ok) out = { data: await res.json(), meta: null, prev: null };
  } else {
    const s = await getScan(id);
    if (s) out = { data: s.data, meta: s.meta, prev: await previousScanOf(s.meta) };
  }
  if (out) cache.set(id, out);
  return out;
}

export default function ReportLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string; tab?: string[] }>();
  const router = useRouter();
  const id = params.id;
  const seg = params.tab?.[0];
  const tab: TabId = isTab(seg) ? seg : "overview";
  const [state, setState] = useState<Loaded | null | "missing">(() => cache.get(id) || null);

  useEffect(() => {
    let alive = true;
    load(id)
      .then((r) => alive && setState(r || "missing"))
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [id]);

  const onTab = (t: TabId) => router.push(t === "overview" ? `/report/${id}` : `/report/${id}/${t}`, { scroll: false });

  if (state === "missing") {
    return (
      <div className="boot">
        <Link href="/" className="boot-logo" aria-label="Sightline home"><Logo size={22} /></Link>
        <h1 className="boot-title">Report not found</h1>
        <p className="text-mute max-w-[460px] text-center">Reports are stored in this browser only. This one was cleared, or it was saved on another device.</p>
        <div className="flex gap-2 mt-6">
          <Link href="/" className="btn-primary">New scan</Link>
          <Link href="/history" className="btn-outline">History</Link>
        </div>
      </div>
    );
  }
  if (!state) return <div className="boot"><span className="pending-line" style={{ width: 160 }} /></div>;

  const url = state.data.meta?.type === "url" ? state.data.meta.targetUrl : null;
  return (
    <>
      <Report
        data={state.data}
        tab={tab}
        onTab={onTab}
        scan={state.meta}
        prev={state.prev}
        onRescan={url ? () => router.push(`/scan?url=${encodeURIComponent(url)}&t=${Date.now()}`) : undefined}
      />
      {children}
    </>
  );
}
