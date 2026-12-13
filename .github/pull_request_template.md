## What and why

## Checklist
- [ ] `npx tsc --noEmit`, `npx eslint src`, `npm test` and `npm run build` pass
- [ ] SSRF protections (`src/lib/ssrf.ts`, request interception) are not weakened
- [ ] New motion respects `prefers-reduced-motion`
- [ ] No secrets or real-site content added
