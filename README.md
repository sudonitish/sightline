# Sightline

See your page through Google's eyes. Paste a URL and watch Sightline inspect it live. You get a straight answer to five questions, every problem pinned on a screenshot of the page, and the exact code to fix each one.

1. **Can Google find it?** Crawl, index, robots, sitemap, canonical, redirects.
2. **Will people click?** Title, description, search preview, share cards, structured data.
3. **Can AI read it?** AI crawler access, `llms.txt`, content structure.
4. **Is it fast?** Lighthouse lab scores and real-visitor Core Web Vitals, kept separate and labelled.
5. **Can people trust it?** Security headers, HTTPS, accessibility.

No accounts. No scan database. Scan history stays in your browser.

Source: https://github.com/sudonitish/sightline

## Run it

Requires Node 22+.

```bash
npm install
# create .env.local from the block below
npm run dev
```

Open http://localhost:3000. Set `ALLOW_PRIVATE_SCAN=true` in `.env.local` to scan localhost while developing.

```bash
npm test          # unit tests for the URL-safety and rate-limit code
npx tsc --noEmit
npx eslint src
npm run build
```

## Run with Docker

The easiest way to run Sightline without installing Node or Chrome. You only need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/sudonitish/sightline.git
cd sightline
docker compose up --build
```

Open http://localhost:3000. Optional settings go in the environment, for example:

```bash
GOOGLE_PAGESPEED_API_KEY=your-key docker compose up --build
```

Or without Compose:

```bash
docker build -t sightline .
docker run -p 3000:3000 -e GOOGLE_PAGESPEED_API_KEY=your-key sightline
```

Scans drive headless Chromium, so Sightline needs a long-running server or container. It will not work on most serverless platforms. On a public deployment, never set `ALLOW_PRIVATE_SCAN`, put it behind a proxy that sets `X-Forwarded-For` (the per-visitor rate limit reads it), and read [SECURITY.md](SECURITY.md).

## Environment variables

Create `.env.local` in the project root and copy the block below. Never commit real keys.

```bash
# --- Scanning ---

# Google PageSpeed Insights API key (Lighthouse + Chrome UX Report data).
# Without it the Speed section may be rate-limited by Google.
# Create one at https://console.cloud.google.com/apis/credentials
GOOGLE_PAGESPEED_API_KEY=your-pagespeed-api-key

# Public base URL, used for metadata, sitemap and OG image links.
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Max scans running at once. Extra requests get HTTP 429. Default: 3.
SCAN_MAX_CONCURRENT=3
# Max scans per visitor per 10 minutes (default 10)
# SCAN_RATE_LIMIT=10
# Length of that window in minutes (default 10)
# SCAN_RATE_WINDOW_MINUTES=10
# Largest pasted HTML accepted, in characters (default 2000000)
# MAX_HTML_CHARS=2000000

# --- Timeouts and size caps (all optional; values outside the range are ignored) ---
# Page load, seconds (5-120, default 30)
# SCAN_PAGE_TIMEOUT_SECONDS=30
# robots.txt / sitemap / llms.txt / bot probes, seconds (2-30, default 6)
# SCAN_FETCH_TIMEOUT_SECONDS=6
# W3C HTML checker, seconds (5-60, default 12)
# SCAN_VALIDATOR_TIMEOUT_SECONDS=12
# Google PageSpeed call, seconds (30-300, default 100)
# PSI_TIMEOUT_SECONDS=100
# Redirects followed, each one re-checked for safety (1-10, default 5)
# SCAN_MAX_REDIRECTS=5
# Size caps in KB (64-4096): robots 512, sitemap 400, other text files 200
# SCAN_MAX_ROBOTS_KB=512
# SCAN_MAX_SITEMAP_KB=400
# SCAN_MAX_TEXTFILE_KB=200

# DEV ONLY. Allow scanning localhost / private IPs (blocked by default as SSRF
# protection). Never enable this on a public deployment.
ALLOW_PRIVATE_SCAN=false

# --- AI insights (planned, not wired up yet) ---

# Server-side only. Do NOT prefix with NEXT_PUBLIC_.
# ANTHROPIC_API_KEY=your-anthropic-api-key
# AI_INSIGHT_MODEL=claude-haiku-5-5
# Per-IP limit for insight requests per hour.
# AI_INSIGHT_RATE_LIMIT=10
```

## Licence and legal

Sightline's code is released under the [MIT licence](LICENSE). It is built on open tools and public services, listed with their licences in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The running app also has Privacy, Terms and Credits pages (`/privacy`, `/terms`, `/credits`).

Sightline is an independent project, not affiliated with or endorsed by Google, the W3C or the Chromium project.

Security reports: see [SECURITY.md](SECURITY.md). Contributing: see [CONTRIBUTING.md](CONTRIBUTING.md).
