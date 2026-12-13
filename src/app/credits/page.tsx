import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Credits & licences",
  description: "The open tools and services Sightline is built on, and the licence each one carries.",
};

type Row = { name: string; role: string; licence: string; href: string };

const SERVICES: Row[] = [
  { name: "Lighthouse (via PageSpeed Insights)", role: "Lab scores for speed, accessibility and best practices", licence: "Software: Apache-2.0. API: Google API Terms", href: "https://developer.chrome.com/docs/lighthouse" },
  { name: "Chrome UX Report", role: "28 days of real-visitor Core Web Vitals", licence: "Data: CC BY-SA 4.0", href: "https://developer.chrome.com/docs/crux" },
  { name: "W3C Nu HTML Checker", role: "HTML validity", licence: "Open-source software. Public service for light use", href: "https://validator.w3.org/nu/" },
  { name: "Headless Chromium / Puppeteer", role: "Renders the page, takes the screenshot", licence: "Chromium: BSD-3-Clause. Puppeteer: Apache-2.0", href: "https://pptr.dev" },
];

const SPECS: Row[] = [
  { name: "schema.org", role: "Structured-data vocabulary checked against", licence: "CC BY-SA 3.0", href: "https://schema.org" },
  { name: "Open Graph protocol", role: "Share-card tags read", licence: "Open Web Foundation Agreement 1.0", href: "https://ogp.me" },
  { name: "RFC 9309", role: "How robots.txt rules are matched", licence: "IETF Trust legal provisions", href: "https://www.rfc-editor.org/rfc/rfc9309" },
];

const LIBS: Row[] = [
  { name: "Next.js, React", role: "Application framework", licence: "MIT", href: "https://nextjs.org" },
  { name: "cheerio", role: "HTML parsing", licence: "MIT", href: "https://cheerio.js.org" },
  { name: "Framer Motion", role: "Animation", licence: "MIT", href: "https://motion.dev" },
  { name: "Lucide", role: "Icons", licence: "ISC", href: "https://lucide.dev" },
  { name: "Recharts, d3-force", role: "Charts", licence: "MIT, ISC", href: "https://recharts.org" },
  { name: "Tailwind CSS", role: "Styling utilities", licence: "MIT", href: "https://tailwindcss.com" },
  { name: "Geist and Geist Mono", role: "Typefaces (Vercel)", licence: "SIL Open Font License 1.1", href: "https://vercel.com/font" },
];

function Table({ rows }: { rows: Row[] }) {
  return (
    <div className="legal-table-wrap">
      <table className="legal-table">
        <thead>
          <tr><th>Name</th><th>Used for</th><th>Licence or terms</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td><a href={r.href} target="_blank" rel="noopener noreferrer">{r.name}</a></td>
              <td>{r.role}</td>
              <td>{r.licence}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CreditsPage() {
  return (
    <LegalPage
      title="Credits & licences"
      intro="Sightline does not invent its own numbers. It stands on open tools and public services, listed here with the licence each one carries."
    >
      <section>
        <h2>Services it calls when you scan</h2>
        <Table rows={SERVICES} />
      </section>
      <section>
        <h2>Specifications it reads</h2>
        <Table rows={SPECS} />
      </section>
      <section>
        <h2>Software and fonts it is built with</h2>
        <Table rows={LIBS} />
        <p>Each of these pulls in further packages under their own licences. The full machine-generated list is in the repository&apos;s <code>THIRD_PARTY_NOTICES.md</code>.</p>
      </section>
      <section>
        <h2>Trademarks</h2>
        <p>Google, Chrome, Chromium, Lighthouse and other names are trademarks of their owners. They are used here only to say what Sightline works with. Sightline is an independent project, not affiliated with or endorsed by any of them.</p>
      </section>
      <section>
        <h2>Sightline itself</h2>
        <p>The Sightline source code is released under the MIT licence. See <code>LICENSE</code> in the repository.</p>
      </section>
    </LegalPage>
  );
}
