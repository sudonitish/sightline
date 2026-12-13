import React from "react";
import Link from "next/link";
import { Icon, Logo } from "@/lib/icons";
import ThemeToggle from "@/components/ThemeToggle";

/** Shared shell for the privacy, terms and credits pages. Server-rendered. */
export function LegalPage({ title, updated, intro, note, children }: { title: string; updated?: string; intro: string; note?: boolean; children: React.ReactNode }) {
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Sightline home"><Logo size={24} /></Link>
          <div className="flex items-center gap-2">
            <Link href="/" className="btn-outline sm"><Icon.ArrowRight style={{ transform: "rotate(180deg)" }} /> Back to Sightline</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="legal">
        <p className="eyebrow">Legal</p>
        <h1>{title}</h1>
        {updated && <p className="legal-updated">Last updated {updated}</p>}
        <p className="legal-intro">{intro}</p>
        {note && <p className="legal-note">This page describes how this open-source project works, in plain language. It is not legal advice and has not been reviewed by a lawyer. If you run your own copy for others, get your own legal review.</p>}
        {children}
        <nav className="legal-nav" aria-label="Legal pages">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/credits">Credits &amp; licences</Link>
        </nav>
      </main>
    </>
  );
}
