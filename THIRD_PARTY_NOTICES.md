# Third-party notices

Sightline is MIT licensed (see `LICENSE`). It is built on, and talks to, the
projects and services below. Each keeps its own license or terms. Names and
logos belong to their owners. Sightline is an independent project and is not
affiliated with or endorsed by Google, the W3C, the Chromium project or any
other party named here.

## Services Sightline calls at scan time

| Service | Used for | Terms |
|---|---|---|
| Google PageSpeed Insights API (Lighthouse, Chrome UX Report field data) | Lab scores and real-visitor Core Web Vitals | Google API Terms of Service. Needs your own API key. Quota-limited. Chrome UX Report data is published under CC BY-SA 4.0, so credit it. |
| W3C Nu HTML Checker (`validator.w3.org/nu`) | HTML validity | Public service meant for light use. For heavy use, run your own copy of the open-source checker. |
| Google favicon service (`s2.googleusercontent.com/s2/favicons`) | Site icons in the report, requested by the visitor's browser | Google's terms. |

## Specifications and vocabularies read, not copied

| Name | Licence or status |
|---|---|
| schema.org vocabulary | CC BY-SA 3.0 |
| Open Graph protocol (ogp.me) | Open Web Foundation Agreement 1.0 |
| RFC 9309 (robots.txt) | IETF Trust legal provisions |

## Runtime dependencies

| Package | Licence |
|---|---|
| next, react, react-dom | MIT |
| puppeteer (drives Chromium) | Apache-2.0 |
| Chromium (downloaded by Puppeteer) | BSD-3-Clause and others |
| cheerio | MIT |
| framer-motion | MIT |
| lucide-react | ISC |
| recharts | MIT |
| d3-force | ISC |
| tailwindcss, @tailwindcss/postcss | MIT |

## Fonts

| Font | Licence |
|---|---|
| Geist, Geist Mono (Vercel) | SIL Open Font License 1.1 |

## Development dependencies

TypeScript (Apache-2.0), ESLint and its plugins (MIT), babel-plugin-react-compiler (MIT).

## Full list

Transitive dependencies are many. To produce the complete list with licences:

```bash
npx license-checker --production --summary
```
