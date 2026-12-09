# Decisions log

| Date | Decision | Why | Alternatives considered |
| --- | --- | --- | --- |
| 2026-12-09 | Work on branch `claude/clever-wozniak-uasirg` instead of `main` | The remote has no `main` branch and the execution environment restricts pushes to its designated branch. Keisha can merge it into `main` in the morning. | Push to `main` / `feature/overnight-build` (not permitted from this environment) |
| 2026-12-09 | Vite 5 + Vitest 2 + Tailwind 3.4 pinned versions | Mature, well-known APIs; Tailwind 3 config-file theming maps cleanly to CSS-variable tokens | Vite 6/7, Tailwind 4 |
| 2026-12-09 | Theme tokens as RGB triplets in CSS variables | Lets Tailwind use `<alpha-value>` and lets accent presets swap the whole brand scale at runtime | HSL tokens, hard-coded palette |
