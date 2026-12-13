# Contributing

Thanks for helping. Sightline is a Next.js 16 app (App Router, React 19, Turbopack).
Next 16 has breaking changes from older versions, so read the relevant guide in
`node_modules/next/dist/docs/` before changing routing or rendering code.

## Setup

```bash
npm install
cp the env block from README.md into .env.local
npm run dev
```

Set `ALLOW_PRIVATE_SCAN=true` in `.env.local` to scan localhost while developing.

## Before you open a pull request

```bash
npx eslint src
npx tsc --noEmit
npm run build
```

All three must pass.

## Ground rules

- **Do not weaken the SSRF protections** (see `SECURITY.md`).
- **One accent colour, no purple, no glass effects.** The visual language is
  deliberate: verdict first, restrained motion, every animation guarded by
  `prefers-reduced-motion`.
- **Label lab and field data.** Never mix real-visitor numbers with Lighthouse
  numbers without saying which is which.
- **Keep checks honest.** A check should say what it tested and what it could not.
  The AI-readiness check tests access and structure. It must not promise citations.
- **No secrets in the repo**, including in test fixtures and screenshots.
- Sample data uses the fictional Brightcrumb Bakery. Do not add real sites'
  content to `public/samples`.

## Project layout

- `src/app/api/analyze/route.ts`: the streaming scan (NDJSON stages)
- `src/lib/ssrf.ts`: URL safety
- `src/lib/aiReadiness.ts`: AI crawler and content checks
- `src/lib/scoring.ts`: scoring and fix derivation
- `src/components/report/`: report sections
- `src/components/landing/`: landing page widgets
- `scripts/sample-site/`: how the sample report is regenerated

## Licence

By contributing you agree your work is released under the MIT licence in `LICENSE`.
