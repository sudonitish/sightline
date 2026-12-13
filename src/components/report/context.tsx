"use client";

import { createContext, useContext } from "react";
import type { DeviceResult, Device, ReportData } from "@/types/report";
import type { Fix, QuestionKey, TabId } from "@/lib/scoring";
import type { ScanMeta } from "@/lib/scanStore";
import type { StageState } from "@/lib/useScan";
import type { StageId } from "@/types/report";

export interface ReportCtx {
  data: ReportData;
  v: DeviceResult | null;
  device: Device;
  host: string;
  favicon: string;
  q: Record<QuestionKey, number | null>;
  overall: number;
  verdict: string;
  fixes: Fix[];
  done: string[];
  toggleDone: (id: string) => void;
  goTab: (t: TabId, anchor?: string) => void;
  /** Lighthouse still running (live scan). */
  psiPending: boolean;
  live?: { stages: Record<StageId, StageState>; status: string; startedAt: number };
  prev?: ScanMeta | null;
}

export const ReportContext = createContext<ReportCtx | null>(null);

export function useReport() {
  const c = useContext(ReportContext);
  if (!c) throw new Error("useReport outside <Report>");
  return c;
}
