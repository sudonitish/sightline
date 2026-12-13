"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/lib/icons";
import { scoreColor } from "@/components/charts";
import { listScans, stashHtml, type ScanMeta } from "@/lib/scanStore";

const looksLikeUrl = (v: string) => /^(https?:\/\/)?(localhost|127\.0\.0\.1|[\w-]+(\.[\w-]+)+)(:\d+)?(\/\S*)?$/i.test(v.trim());

export function ScanForm({ variant = "hero" }: { variant?: "hero" | "cta" }) {
  const hero = variant === "hero";
  const uid = hero ? "sl" : "sl-cta";
  const router = useRouter();
  const [mode, setMode] = useState<"url" | "html">("url");
  const [url, setUrl] = useState("");
  const [html, setHtml] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "url") {
      const v = url.trim();
      if (!looksLikeUrl(v)) return setError("That doesn't look like a web address. Try something like example.com.");
      setBusy(true);
      router.push(`/scan?url=${encodeURIComponent(v)}`);
    } else {
      if (html.trim().length < 20) return setError("Paste the full HTML source of a page.");
      try {
        stashHtml(html);
      } catch {
        return setError("That HTML is too large to hand over. Try scanning the live URL instead.");
      }
      setBusy(true);
      router.push("/scan?mode=html");
    }
  };

  return (
    <div className="w-full max-w-[600px] mx-auto">
      <form onSubmit={submit} noValidate>
        <AnimatePresence mode="wait" initial={false}>
          {mode === "url" ? (
            <motion.div key="url" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
              <div className={`hero-search${error ? " has-error" : ""}`}>
                <Icon.Globe className="text-mute2 shrink-0" />
                <label htmlFor={`${uid}-url`} className="sr-only">Website URL</label>
                <input
                  id={`${uid}-url`}
                  type="text"
                  inputMode="url"
                  placeholder="yourwebsite.com/page"
                  value={url}
                  onChange={(e) => { setUrl(e.target.value); setError(null); }}
                  autoComplete="url"
                  spellCheck={false}
                  autoFocus={hero}
                  aria-invalid={!!error}
                  aria-describedby={error ? `${uid}-err` : undefined}
                />
                <button type="submit" className="hs-btn" disabled={!url.trim() || busy}>
                  {busy ? <span className="spin" /> : null}
                  Inspect
                  <Icon.ArrowRight />
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="html" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="flex flex-col gap-3">
              <label htmlFor={`${uid}-html`} className="sr-only">HTML source</label>
              <textarea
                id={`${uid}-html`}
                className="html-input"
                placeholder={"<!DOCTYPE html>\n<html>…paste a full page's source…</html>"}
                value={html}
                onChange={(e) => { setHtml(e.target.value); setError(null); }}
                aria-invalid={!!error}
                aria-describedby={error ? `${uid}-err` : undefined}
              />
              <button type="submit" className="btn-primary self-center" disabled={!html.trim() || busy}>
                Inspect HTML <Icon.ArrowRight />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      <div className="hero-under">
        {error ? (
          <span id={`${uid}-err`} role="alert" className="text-c-rose font-medium">{error}</span>
        ) : (
          <>
            <button type="button" className="link-btn" onClick={() => { setMode(mode === "url" ? "html" : "url"); setError(null); }}>
              {mode === "url" ? "Or paste HTML source" : "Scan a live URL instead"}
            </button>
            <span className="text-mute2" aria-hidden="true">·</span>
            <Link href="/report/sample" className="link-btn">See a sample report</Link>
          </>
        )}
      </div>

      {hero && <RecentScans />}
    </div>
  );
}

function RecentScans() {
  const [recent, setRecent] = useState<ScanMeta[]>([]);
  useEffect(() => {
    listScans().then((all) => {
      const seen = new Set<string>();
      setRecent(all.filter((s) => s.type === "url" && !seen.has(s.host) && seen.add(s.host)).slice(0, 4));
    });
  }, []);
  // The slot is always rendered so the chips loading from IndexedDB never shift the page.
  if (!recent.length) return <div className="recent-slot" aria-hidden />;
  return (
    <div className="recent-slot">
    <motion.div className="recent" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
      <span className="text-mute2">Recent</span>
      {recent.map((s) => (
        <Link key={s.id} href={`/report/${s.id}`} className="recent-chip">
          <i style={{ background: scoreColor(s.overall) }} />
          {s.host}
          <b>{s.overall}</b>
        </Link>
      ))}
      <Link href="/history" className="recent-chip ghost">All <Icon.ArrowRight /></Link>
    </motion.div>
    </div>
  );
}
