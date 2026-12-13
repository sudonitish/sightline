import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms",
  description: "Plain-language terms for using Sightline: scan what you are allowed to scan, results are guidance, no warranty.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      updated="13 December 2026"
      note
      intro="Short and plain. By using Sightline you agree to the points below."
    >
      <section>
        <h2>Scan only what you are allowed to scan</h2>
        <p>Use Sightline on sites you own or run, or where you have the owner&apos;s permission. Do not use it to probe, overload or attack anyone else&apos;s site. Sightline requests pages the way a normal browser would, and checks <code>robots.txt</code> and the same public files a search engine reads, but that does not give you permission to scan a site whose owner forbids it.</p>
      </section>

      <section>
        <h2>What it will not do</h2>
        <ul>
          <li>It refuses private, internal and local network addresses, on purpose. This protects other people&apos;s networks and cannot be switched off on a public copy.</li>
          <li>It limits how many scans run at once and how large a page it will read.</li>
          <li>Do not try to bypass those limits, flood the service, or use it to reach anything other than public web pages.</li>
        </ul>
      </section>

      <section>
        <h2>Results are guidance, not guarantees</h2>
        <p>Scores and fixes are automated checks. They can be wrong, out of date or miss context. A good score does not promise a better ranking, and the AI readiness check tests access and structure only. It cannot promise that any assistant will cite or recommend your page. Test changes before you ship them.</p>
      </section>

      <section>
        <h2>Third-party data</h2>
        <p>Reports include data from other services, such as Google&apos;s Lighthouse and Chrome UX Report and the W3C HTML Checker. Their terms apply to that data, and they may be slow, rate-limited or unavailable. When one fails, the report says so and shows the rest. See <Link href="/credits">Credits &amp; licences</Link>.</p>
      </section>

      <section>
        <h2>Open source</h2>
        <p>Sightline&apos;s code is released under the MIT licence. You may run, modify and redistribute it under that licence. Those rights cover the code, not other people&apos;s trademarks. Sightline is independent and not affiliated with or endorsed by Google, the W3C, the Chromium project or any company named in it.</p>
      </section>

      <section>
        <h2>No warranty, limited liability</h2>
        <p>Sightline is provided &quot;as is&quot;, without warranty of any kind. To the fullest extent the law allows, the authors and the operator of a copy are not liable for any loss arising from using it or relying on its results. Nothing here limits liability that cannot lawfully be limited.</p>
      </section>

      <section>
        <h2>Running your own copy</h2>
        <p>If you host Sightline for others, you are the operator. You are responsible for your hosting, logs, rate limiting and for keeping the scan protections on. See <code>SECURITY.md</code> in the repository, and never enable private-network scanning on a public site.</p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>These terms may change. The date above shows the latest version. Continued use means you accept the current one.</p>
      </section>
    </LegalPage>
  );
}
