"use client";

import type { ReportData } from "@/types/report";
import { snapshot, type ScoreSnapshot } from "@/lib/scoring";

/*
 * Local scan history in IndexedDB (reports include base64 screenshots, which
 * blow past localStorage's ~5 MB quota). Two stores: lightweight `meta` rows for
 * lists, and the full `data` payload loaded only when a report is opened.
 */

export interface ScanMeta extends ScoreSnapshot {
  id: string;
  url: string;
  host: string;
  createdAt: number;
  type: "url" | "html";
}

const DB = "sightline";
const VERSION = 1;
const MAX_SCANS = 40;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "id" }).createIndex("createdAt", "createdAt");
      if (!db.objectStoreNames.contains("data")) db.createObjectStore("data");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(stores: string[], mode: IDBTransactionMode, run: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(stores, mode);
        const r = run(t);
        t.oncomplete = () => resolve(r ? r.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export async function saveScan(data: ReportData): Promise<ScanMeta> {
  const meta: ScanMeta = {
    id: newId(),
    url: data.meta.type === "html" ? "Pasted HTML" : data.meta.finalUrl || data.meta.targetUrl,
    host: data.meta.host || (data.meta.type === "html" ? "pasted-html" : ""),
    createdAt: Date.now(),
    type: data.meta.type,
    ...snapshot(data),
  };
  await tx(["meta", "data"], "readwrite", (t) => {
    t.objectStore("meta").put(meta);
    t.objectStore("data").put(data, meta.id);
  });
  prune().catch(() => {});
  return meta;
}

export async function listScans(): Promise<ScanMeta[]> {
  try {
    const all = (await tx<ScanMeta[]>(["meta"], "readonly", (t) => t.objectStore("meta").getAll())) || [];
    return all.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function getScan(id: string): Promise<{ meta: ScanMeta; data: ReportData } | null> {
  const [meta, data] = await Promise.all([
    tx<ScanMeta>(["meta"], "readonly", (t) => t.objectStore("meta").get(id)),
    tx<ReportData>(["data"], "readonly", (t) => t.objectStore("data").get(id)),
  ]);
  return meta && data ? { meta, data } : null;
}

export async function deleteScan(id: string) {
  await tx(["meta", "data"], "readwrite", (t) => {
    t.objectStore("meta").delete(id);
    t.objectStore("data").delete(id);
  });
}

/** Most recent earlier scan of the same host, for the re-scan diff. */
export async function previousScanOf(meta: ScanMeta): Promise<ScanMeta | null> {
  const all = await listScans();
  return all.find((s) => s.host === meta.host && s.type === meta.type && s.createdAt < meta.createdAt) || null;
}

async function prune() {
  const all = await listScans();
  const stale = all.slice(MAX_SCANS);
  for (const s of stale) await deleteScan(s.id);
}

/* ---------- Pasted-HTML hand-off between landing and /scan ---------- */

const HTML_KEY = "sightline:pending-html";
export const stashHtml = (html: string) => sessionStorage.setItem(HTML_KEY, html);
export const takeHtml = () => {
  const h = sessionStorage.getItem(HTML_KEY);
  return h;
};

/* ---------- Fix checklist ("mark done") ---------- */

const doneKey = (host: string) => `sightline:done:${host}`;
export const readDone = (host: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(doneKey(host)) || "[]");
  } catch {
    return [];
  }
};
export const writeDone = (host: string, ids: string[]) => {
  try {
    localStorage.setItem(doneKey(host), JSON.stringify(ids));
  } catch {}
};
