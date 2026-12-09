# Overnight build — progress

> Memory for every overnight run. Update after each unit of work.
> Working branch: `claude/clever-wozniak-uasirg` (the session's designated branch — see DECISIONS.md).

## Repo audit (P0)
Repo contained only `.gitignore` and a stale `docs/RUN_LOCK` from a previous run that never got past the lock commit. Fresh start.

## Phases
- [x] P0 Recon & setup — Vite + React 18 + TS strict + Tailwind + ESLint/Prettier + Vitest, CI + Pages workflows
- [ ] P1 Brand & design system (name, logo, tokens, fonts, UI kit, /design page)
- [ ] P2 App shell (layout, sidebar, drawer, bottom nav, routing, command palette, toasts, onboarding, storage + schema versioning)
- [ ] P3 Data model & logic (types, zod, store, pure finance logic + tests, demo data)
- [ ] P4 Overview dashboard
- [ ] P5 Core pages (Transactions, Accounts, Budget, Goals, Recurring/Bills, Settings)
- [ ] P6 Reports + insight engine + assistant
- [ ] P7 Extended features
- [ ] P8 PWA, import/export, a11y, performance
- [ ] P9 Tests & visual QA
- [ ] P10 Docs & deploy
- [ ] P11 Polish loop (x2 minimum)

## Next step
Continue with P1.
