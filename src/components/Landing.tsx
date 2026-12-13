import React from "react";
import Link from "next/link";
import { Icon, Logo } from "@/lib/icons";
import ThemeToggle from "@/components/ThemeToggle";
import { ScanForm } from "@/components/landing/ScanForm";
import { HeroDemo } from "@/components/landing/HeroDemo";

/* Server-rendered landing. Only the scan form, the demo and the theme toggle hydrate. */

const SOURCES = ["Lighthouse", "Chrome UX Report", "W3C Nu Validator", "schema.org", "Open Graph"];

export default function Landing() {
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" aria-label="Sightline home"><Logo size={24} /></Link>
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            <a href="#questions" className="nav-link">What it checks</a>
            <a href="#fixes" className="nav-link">Fixes</a>
            <a href="#how" className="nav-link">How it works</a>
            <Link href="/history" className="nav-link">History</Link>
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
                <li><b>0</b> sign-ups</li>
              </ul>
            </div>
            <div className="hero-demo-wrap">
              <HeroDemo />
            </div>
          </div>
        </section>

        <section className="sources" aria-label="Data sources">
          <div className="landing-container">
            <span className="sources-label">Built on the sources Google itself uses</span>
            <ul>
              {SOURCES.map((s) => <li key={s}>{s}</li>)}
            </ul>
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

            <div className="l-bento reveal">
              <article className="l-card span-7">
                <div className="l-card-top"><span className="l-num">01</span><Icon.ScanEye /></div>
                <h3>Can Google find it?</h3>
                <p>Indexability, robots.txt, canonical, redirects, heading outline, JavaScript dependence and W3C validity.</p>
                <ul className="mini-checks">
                  <li className="ok"><Icon.CheckCircle /> Indexable, no noindex</li>
                  <li className="ok"><Icon.CheckCircle /> Canonical points to itself</li>
                  <li className="bad"><Icon.XCircle /> No H1 heading</li>
                  <li className="warn"><Icon.AlertTriangle /> Main content needs JavaScript</li>
                </ul>
              </article>

              <article className="l-card span-5">
                <div className="l-card-top"><span className="l-num">02</span><Icon.Search /></div>
                <h3>Will people click?</h3>
                <p>Your result exactly as Google shows it, with pixel-width meters and share cards.</p>
                <div className="mini-serp">
                  <span className="mini-serp-url">brightcrumb.example › menu</span>
                  <span className="mini-serp-title">Country sourdough, baked before sunrise | Brightcru…</span>
                  <span className="mini-serp-desc">48-hour ferment, crackling crust. Order by 9pm for next-morning pickup.</span>
                  <span className="mini-meter"><i style={{ width: "92%" }} /></span>
                  <span className="mini-meter-label">Title 67 chars · 612px · truncated</span>
                </div>
              </article>

              <article className="l-card span-12 featured">
                <div className="l-card-top"><span className="l-num">03</span><span className="new-badge">New</span><Icon.Bot /></div>
                <h3>Can AI read it?</h3>
                <p>ChatGPT, Claude and Perplexity answer questions from pages like yours. Sightline checks which AI crawlers robots.txt lets in, whether your server turns them away, whether the text exists without JavaScript, and whether the page is easy to quote and attribute.</p>
                <div className="mini-headers">
                  {[
                    ["OAI-SearchBot", true],
                    ["ChatGPT-User", true],
                    ["Claude-SearchBot", true],
                    ["PerplexityBot", false],
                    ["Content without JavaScript", true],
                    ["Organization markup", false],
                    ["llms.txt", false],
                  ].map(([h, ok]) => (
                    <span key={h as string} className={ok ? "ok" : "bad"}>{ok ? <Icon.Check /> : <Icon.X />}{h as string}</span>
                  ))}
                </div>
              </article>

              <article className="l-card span-5">
                <div className="l-card-top"><span className="l-num">04</span><Icon.Zap /></div>
                <h3>Is it fast?</h3>
                <p>What real visitors feel (Chrome UX Report), next to Lighthouse lab numbers. Always labelled, never mixed up.</p>
                <div className="mini-cwv">
                  {[
                    { m: "LCP", v: "2.1 s", g: 78, n: 15 },
                    { m: "INP", v: "180 ms", g: 84, n: 11 },
                    { m: "CLS", v: "0.04", g: 91, n: 6 },
                  ].map((r) => (
                    <div key={r.m} className="mini-cwv-row">
                      <span>{r.m}</span>
                      <span className="mini-dist"><i style={{ width: `${r.g}%`, background: "var(--c-emerald)" }} /><i style={{ width: `${r.n}%`, background: "var(--c-amber)" }} /><i style={{ flex: 1, background: "var(--c-rose)" }} /></span>
                      <b>{r.v}</b>
                    </div>
                  ))}
                </div>
              </article>

              <article className="l-card span-7">
                <div className="l-card-top"><span className="l-num">05</span><Icon.Shield /></div>
                <h3>Can everyone use it safely?</h3>
                <p>Security headers with the risk each one covers, HTTPS, mixed content and cookies, plus accessibility audits and alt-text coverage.</p>
                <div className="mini-headers">
                  {[
                    ["Strict-Transport-Security", true],
                    ["Content-Security-Policy", false],
                    ["X-Content-Type-Options", true],
                    ["Referrer-Policy", true],
                    ["Permissions-Policy", false],
                    ["X-Frame-Options", true],
                  ].map(([h, ok]) => (
                    <span key={h as string} className={ok ? "ok" : "bad"}>{ok ? <Icon.Check /> : <Icon.X />}{h as string}</span>
                  ))}
                </div>
              </article>
            </div>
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
            <div className="fix-demo reveal" aria-hidden>
              <div className="fix active">
                <div className="fix-row">
                  <span className="fix-check"><Icon.Square /></span>
                  <span className="fix-main">
                    <span className="fix-title"><span className="fix-pin" style={{ background: "var(--c-amber)" }}>2</span>No share image (og:image)</span>
                    <span className="fix-meta"><span className="fix-impact" style={{ color: "var(--c-amber)" }}><i style={{ background: "var(--c-amber)" }} />Medium</span></span>
                  </span>
                </div>
                <div className="fix-body-inner">
                  <p className="fix-why">Links shared on Slack, LinkedIn, WhatsApp or X show as a bare text card. A 1200×630 image gets far more clicks.</p>
                  <div className="fix-code">
                    <div className="fix-code-head"><span>Add to your HTML</span><span className="copy-btn"><Icon.Copy /> Copy</span></div>
                    <pre><code>{`<meta property="og:image" content="https://brightcrumb.example/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}</code></pre>
                  </div>
                </div>
              </div>
              <div className="fix done">
                <div className="fix-row">
                  <span className="fix-check"><Icon.SquareCheck /></span>
                  <span className="fix-main"><span className="fix-title">Title gets cut off in search results</span><span className="fix-meta"><span className="fix-value">67 chars</span></span></span>
                </div>
              </div>
              <div className="fix">
                <div className="fix-row">
                  <span className="fix-check"><Icon.Square /></span>
                  <span className="fix-main"><span className="fix-title">No HSTS header</span><span className="fix-meta"><span className="fix-impact" style={{ color: "var(--c-amber)" }}><i style={{ background: "var(--c-amber)" }} />Medium</span></span></span>
                </div>
              </div>
            </div>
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
              </li>
              <li>
                <span className="step-n">2</span>
                <h3>Watch it get inspected</h3>
                <p>Headless Chromium and Lighthouse run in parallel. Each section of the report fills in the moment its check finishes.</p>
              </li>
              <li>
                <span className="step-n">3</span>
                <h3>Fix, then re-scan</h3>
                <p>Work down the ranked checklist and re-scan. History shows the score delta and which fixes landed.</p>
              </li>
            </ol>
            <div className="cta-band reveal">
              <div>
                <h2>Ready when you are.</h2>
                <p>Try it on your homepage, or open a finished report first.</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <a href="#top" className="btn-primary">Scan a page <Icon.ArrowUp /></a>
                <Link href="/report/sample" className="btn-outline">Open the sample report</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="landing-container site-footer-inner">
          <div className="flex flex-col gap-2 max-w-[300px]">
            <Logo size={20} />
            <p>Technical SEO, speed and trust diagnostics for any URL, with the fix for every finding.</p>
          </div>
          <div className="text-[12.5px] text-mute">© 2026 Sightline · Data from {SOURCES.join(" · ")}</div>
        </div>
      </footer>
    </>
  );
}
