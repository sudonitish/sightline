This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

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

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
