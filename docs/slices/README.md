# Slices

Status: Living · Last updated: 2026-12-26 · Owner: product owner

A slice is the unit of work: one feature part, one PR, one risk tier. Each slice has one file here, named `<spec>-<nn>-<kebab-title>.md` (for example `A-05-07-tickets-and-qr-page.md`). The file holds the plan, progress and hand-over for that slice only, so no shared task file grows without limit [RN-21, RN-22].

Rules:
- Create the file with `/slice-plan` after the spec is approved; copy [_template.md](_template.md).
- Keep it under 10 KB (CI warns about a larger new one). Lasting facts go to the spec, a domain doc or an ADR, never here.
- The "Stopped at" line is updated when a session ends so any session can resume.
- **The Status line is the slice's only status:** `Planned`, `In progress`, `In review` or `Done (#PR, date)`, then ` · Tier: … · Branch: …`. The slice's own pull request sets it to `Done (#PR, date)` before it merges; no pull request is opened to record a status. `Done` counts only on `main`: on a branch it means "done when this merges". After that the file is history.
- `node scripts/roadmap-status.mjs` prints every slice's status, `node scripts/roadmap-status.mjs A-11b` one spec's. The [roadmap](../roadmap.md) holds phases only.
- What a slice leaves undone goes to `docs/backlog/from-<slice-id>.md` ([rules](../backlog/README.md)).
