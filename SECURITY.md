# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use the repository's
private vulnerability reporting (https://github.com/sudonitish/sightline/security/advisories/new).
Include steps to reproduce and the impact you expect. You can expect an
acknowledgement within a few days.

## What matters most here

Sightline fetches URLs on behalf of whoever uses it, which makes it a natural
target for server-side request forgery (SSRF). These protections are the core of
the project, so changes to them get extra scrutiny:

- `src/lib/ssrf.ts`: DNS resolution plus IP classification, per-hop redirect
  validation, response size caps and timeouts.
- `src/app/api/analyze/route.ts`: Puppeteer request interception (every request
  the browser makes is checked), input size limit and a concurrency cap.

Please do not weaken or bypass these in a pull request. If you find a way around
them, that is exactly the kind of report we want.

## Deployment notes

- `ALLOW_PRIVATE_SCAN=true` lets the scanner reach localhost and private
  addresses. It is for local development only. Never set it on a public deployment.
- Keep API keys server-side. Never prefix a secret with `NEXT_PUBLIC_`.
- Put the app behind rate limiting appropriate for your traffic. The built-in
  concurrency cap (`SCAN_MAX_CONCURRENT`) limits parallel scans, not total volume.
