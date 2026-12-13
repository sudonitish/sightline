import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Sightline sends, what it keeps, and where. Short version: no accounts, no scan database, history stays in your browser.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="13 December 2026"
      note
      intro="Sightline has no accounts and keeps no database of scans. This page says exactly what happens to the address or HTML you submit, so you can decide what is safe to scan."
    >
      <section>
        <h2>What you send</h2>
        <p>When you start a scan you submit either a web address (URL) or the HTML source of a page. That is all Sightline asks for. There is no sign-up, name or email.</p>
      </section>

      <section>
        <h2>What the server does with it</h2>
        <ul>
          <li>It opens your URL in a headless browser, the way a visitor would, and reads the page, its <code>robots.txt</code>, sitemap and <code>llms.txt</code>.</li>
          <li>For the AI readiness check it requests your page a few more times using the names of well-known AI crawlers, to see whether your server turns them away.</li>
          <li>It does not write your page, screenshot or results to a database or disk. Results are streamed back to your browser and then forgotten by the app.</li>
        </ul>
      </section>

      <section>
        <h2>Who else receives data</h2>
        <p>To produce a report, Sightline passes some of what you submit to other services. Each has its own privacy policy.</p>
        <ul>
          <li><strong>Google PageSpeed Insights.</strong> Receives the URL you scan (not pasted HTML), to run Lighthouse and return real-visitor Chrome UX Report data.</li>
          <li><strong>W3C HTML Checker.</strong> Receives the page&apos;s HTML source, including HTML you paste, to check validity.</li>
          <li><strong>Google favicon service.</strong> Your browser requests the site&apos;s icon from Google using the site&apos;s hostname, so Google can see which hostnames you view in reports.</li>
        </ul>
        <p>Because of this, do not scan or paste pages that contain secrets or private data. Scan public pages, or pages you are happy to share with those services.</p>
      </section>

      <section>
        <h2>What stays in your browser</h2>
        <ul>
          <li><strong>Scan history</strong> (IndexedDB): your past reports, so you can revisit and compare them. Kept until you delete them.</li>
          <li><strong>Fix ticks and theme</strong> (local storage): which fixes you marked done, per site, and your light or dark choice.</li>
          <li><strong>Pasted HTML</strong> (session storage): held briefly to hand it to the scanner, cleared when the tab closes.</li>
        </ul>
        <p>Sightline sets no cookies and includes no analytics or advertising trackers. Delete your history from the History page, or clear this site&apos;s data in your browser settings.</p>
      </section>

      <section>
        <h2>Logs kept by whoever hosts it</h2>
        <p>The app does not intentionally record what you scan. The company or person running a particular copy of Sightline, and their hosting or network provider, may keep ordinary server logs such as IP address, time and requested address. Scan addresses appear in those requests. If you use a copy run by someone else, their policy applies on top of this page.</p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Scan only what you are comfortable sending to the services above.</li>
          <li>Delete history at any time. There is nothing on our side to delete.</li>
          <li>Because there are no accounts, there is no profile to access, export or erase beyond what is in your own browser.</li>
        </ul>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If this changes, the date above changes. Sightline is open source, so the code behind every statement here can be read in the repository.</p>
      </section>
    </LegalPage>
  );
}
