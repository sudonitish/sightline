# Sample report source

`/report/sample` is built from **Brightcrumb Bakery**, a fictional site made for this project
(`brightcrumb.example` is a reserved domain, so it belongs to nobody). It contains deliberate SEO flaws.

Files here:
- `index.html`, `hero.svg`: the fictional site.
- `robots.txt`: authored for the sample. It blocks PerplexityBot (an AI search bot, so it shows as a fix) and GPTBot/CCBot (training bots, shown as "your call").
- `build-sample.cts`: merges an on-page scan and two Lighthouse runs into `public/samples/sample.json`.
- `build-ai.mts`: adds the "Can AI read it?" data using the app's real analyzer (`src/lib/aiReadiness.ts`).
  The bot probe is not run for the sample, and llms.txt is treated as absent.

To regenerate:

1. Set `ALLOW_PRIVATE_SCAN=true` in `.env.local` (the scanner refuses localhost otherwise), copy `index.html` + `hero.svg` into `public/demo/`, and run the app on :3123.
2. Scan `http://localhost:3123/demo/index.html`; export that scan's data JSON (`onpage.json`).
3. Run Lighthouse locally (PSI cannot reach localhost):
   `npx lighthouse http://localhost:3123/demo/index.html --output=json --output-path=lhr-mobile.json`
   and again with `--preset=desktop` → `lhr-desktop.json`.
4. `node build-sample.cts onpage.json lhr-mobile.json lhr-desktop.json ../../public/samples/sample.json`
5. `node build-ai.mts`
6. Remove `public/demo/` again and unset `ALLOW_PRIVATE_SCAN`.
