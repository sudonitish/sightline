import React from "react";
import Link from "next/link";
import { Icon, Logo } from "@/lib/icons";
import ThemeToggle from "@/components/ThemeToggle";
import { ScanForm } from "@/components/landing/ScanForm";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { UnderTheHood } from "@/components/landing/UnderTheHood";
import { PointerGlow } from "@/components/landing/PointerGlow";
import { QuestionExplorer } from "@/components/landing/QuestionExplorer";
import { FixPlayground } from "@/components/landing/FixPlayground";

/* Server-rendered landing. Only the scan form, the demo and the theme toggle hydrate. */

const FAQ: { q: string; a: string }[] = [
  { q: "Do you store my pages or scan results?", a: "No. Sightline keeps no database of scans. Your history lives in your own browser (IndexedDB) and you can delete it any time from the History page." },
  { q: "Why can't I scan localhost or an internal site?", a: "The scanner runs on a server, so it refuses private and internal addresses to stop it being used to probe networks. Paste the page's HTML instead, or scan the deployed URL." },
  { q: "Why does my speed score differ from PageSpeed Insights?", a: "It shouldn't by much: lab numbers come from the same Lighthouse. Sightline also shows real-visitor field data from the Chrome UX Report, and labels each as lab or field so they are never mixed up." },
  { q: "What does the AI readiness check actually test?", a: "Whether your robots.txt lets AI search and assistant crawlers in, whether your server turns them away, whether the text exists without JavaScript, and whether the page is easy to quote and attribute. It checks access and structure. It cannot promise to be cited." },
  { q: "How long does a scan take, and is it free?", a: "About thirty seconds, and yes, it is free with no account. Lighthouse is the slow part, so the report fills in as each check finishes instead of making you wait." },
];

export default function Landing() {
  return (
    <>
      <PointerGlow />
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Sightline home"><Logo size={24} /></Link>
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            <a href="#questions" className="nav-link">What it checks</a>
            <a href="#fixes" className="nav-link">Fixes</a>
            <a href="#powered" className="nav-link">Under the hood</a>
            <a href="#how" className="nav-link">How it works</a>
            <a href="#faq" className="nav-link">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/report/sample" className="btn-outline sm max-sm:hidden">Sample report</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main>
        {/* ---------- Hero ---------- */}
        <section className="hero">
          <div className="hero-grid-hot" aria-hidden />
          <div className="landing-container">
            <div className="hero-copy">
              <p className="hero-eyebrow"><span className="live-dot static" /> Free · no sign-up · about 30 seconds</p>
              <h1 className="hero-title">
                See your page through
                <br />
                <span className="text-accent">Google&apos;s eyes.</span>
              </h1>
              <p className="hero-sub">
                Paste a URL and watch Sightline inspect it live. You get a straight answer to five questions, every problem pinned on
                the page, and the exact code to fix it.
              </p>
              <ScanForm />
              <ul className="hero-proof" aria-label="At a glance">
                <li><b>5</b> questions, one verdict</li>
                <li><b>7</b> live checks in parallel</li>
                <li><b>Code</b> for every fix</li>
              </ul>
            </div>
            <div className="hero-demo-wrap">
              <HeroDemo />
            </div>
          </div>
        </section>

        {/* ---------- Five questions ---------- */}
        <section className="l-section" id="questions">
          <div className="landing-container">
            <div className="l-head">
              <p className="eyebrow">What it checks</p>
              <h2>Five questions, answered straight.</h2>
              <p>No wall of scores. Every check rolls up into a question you&apos;d actually ask, with a one-line answer and a score.</p>
            </div>

            <div className="reveal"><QuestionExplorer /></div>
          </div>
        </section>

        {/* ---------- Fixes ---------- */}
        <section className="l-section alt" id="fixes">
          <div className="landing-container l-split">
            <div className="l-head left">
              <p className="eyebrow">Fixes, not findings</p>
              <h2>Every problem comes with the line of code that fixes it.</h2>
              <p>Fixes are ranked by impact and tied to their pin on the page. Copy the snippet, tick it off, then re-scan to confirm the score moved.</p>
              <ul className="l-bullets">
                <li><Icon.Check /> Ranked by impact across all five questions</li>
                <li><Icon.Check /> Copy-ready HTML, header and JSON-LD snippets</li>
                <li><Icon.Check /> A checklist that remembers what you have done</li>
                <li><Icon.Check /> Re-scan diff: what you fixed, what is new</li>
              </ul>
            </div>
            <div className="reveal"><FixPlayground /></div>
          </div>
        </section>

        {/* ---------- Powered by ---------- */}
        <section className="l-section alt" id="powered">
          <div className="landing-container">
            <div className="l-head">
              <p className="eyebrow">Under the hood</p>
              <h2>No black box. Just tools you can check.</h2>
              <p>Sightline does not invent its own numbers. Every score traces back to an open, well-known source, and is labelled as lab or field data.</p>
            </div>
            <div className="reveal"><UnderTheHood /></div>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section className="l-section" id="how">
          <div className="landing-container">
            <div className="l-head">
              <p className="eyebrow">How it works</p>
              <h2>Thirty seconds, start to fix list.</h2>
            </div>
            <ol className="steps reveal">
              <li>
                <span className="step-n">1</span>
                <h3>Paste a URL</h3>
                <p>Or paste raw HTML for pages that aren&apos;t live yet. Nothing to install, no account.</p>
                <div className="step-vis sv-input" aria-hidden><span>https://yoursite.com</span><b>Inspect</b></div>
              </li>
              <li>
                <span className="step-n">2</span>
                <h3>Watch it get inspected</h3>
                <p>Headless Chromium and Lighthouse run in parallel. Each section of the report fills in the moment its check finishes.</p>
                <div className="step-vis sv-stages" aria-hidden>
                  <span className="ok"><Icon.Check /> Load the page</span>
                  <span className="ok"><Icon.Check /> Check robots.txt</span>
                  <span className="ok"><Icon.Check /> AI readiness</span>
                  <span className="run"><i className="spin" /> Lighthouse · mobile</span>
                </div>
              </li>
              <li>
                <span className="step-n">3</span>
                <h3>Fix, then re-scan</h3>
                <p>Work down the ranked checklist and re-scan. History shows the score delta and which fixes landed.</p>
                <div className="step-vis sv-delta" aria-hidden>
                  <span className="sv-before">61</span><Icon.ArrowRight /><span className="sv-after">73</span>
                  <em>▲ 12</em><small>3 fixed · 1 new</small>
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section className="l-section alt" id="faq">
          <div className="landing-container">
            <div className="l-head">
              <p className="eyebrow">Questions</p>
              <h2>Things people ask first.</h2>
            </div>
            <div className="faq reveal">
              {FAQ.map((f) => (
                <details key={f.q} className="faq-item">
                  <summary><span>{f.q}</span><Icon.ChevronDown /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Closing call to action ---------- */}
        <section className="l-section">
          <div className="landing-container">
            <div className="cta-band reveal">
              <h2>Ready when you are.</h2>
              <p>Paste a URL. About thirty seconds later you have a ranked fix list.</p>
              <ScanForm variant="cta" />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="landing-container site-footer-inner">
          <div className="flex flex-col gap-3 max-w-[320px]">
            <Logo size={20} />
            <p>Technical SEO, speed and trust diagnostics for any URL, with the fix for every finding.</p>
          </div>
          <nav className="footer-cols" aria-label="Footer">
            <div>
              <h3>Product</h3>
              <Link href="/report/sample">Sample report</Link>
              <Link href="/history">Scan history</Link>
              <a href="#top">Scan a page</a>
            </div>
            <div>
              <h3>Learn more</h3>
              <a href="#questions">What it checks</a>
              <a href="#powered">Under the hood</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <h3>Legal</h3>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/credits">Credits &amp; licences</Link>
              <a href="https://github.com/sudonitish/sightline" target="_blank" rel="noopener noreferrer">Source on GitHub</a>
            </div>
          </nav>
        </div>
        <div className="landing-container footer-base">
          <span>© 2026 Sightline</span>
          <span>No accounts. No scan database. History stays in your browser.</span>
          <p className="footer-note">Sightline is an independent, open-source project. It is not affiliated with or endorsed by Google, the W3C or the Chromium project. Product names belong to their owners.</p>
        </div>
      </footer>
    </>
  );
}
