# Shifa

Multi-tenant clinic platform for Syria (Aleppo, Azaz): clinic web, super admin, waiting-room display, public booking pages, Flutter patient app. This repository is public.

## Where things are
- Where work stands, read first: `docs/handover.md` · docs map `docs/README.md` · what is next `docs/roadmap.md` · a slice's plan and status `docs/slices/` · decisions `docs/adr/README.md` · questions for the owner `docs/open-decisions.md`
- Risk tiers, what waits for the owner, definition of done: `docs/process/development-workflow.md`
- Work runs in cloud Project threads (`docs/process/cloud-sessions.md`, pitfalls `docs/process/cloud-pitfalls.md`), from two Claude accounts, one at a time; emulator, phones and Windows-only work run locally (`docs/process/wsl2-setup.md`).

## Commands
- `pnpm install`; `pnpm env:check` prints the fix when tools misbehave. Dart and Flutter only through `node scripts/dart.mjs <dart|flutter> ...`.
- A change's tests: `pnpm --filter <package> exec vitest run <files>`. Before a push also `pnpm exec biome check --write .` (format, imports) and `pnpm exec turbo run typecheck lint --filter=<package>`. The full gate is CI's `verify (full)` (`docs/process/verify.md`). Database tests and journeys need Docker.
- After a contract, token or text change: `node scripts/check-drift.mjs --full --fix`.
- `pnpm --filter @shifa/clinic-web dev` (5173), `@shifa/admin-web` (5174); `/api` goes to `SHIFA_API_URL`.

## Never
- Real patient data, secrets, credentials, production hosts or private notes in the repository; synthetic data only (`docs/compliance/data-handling.md`).
- Hand edits to generated files, lockfiles, `docs/research/archive/`, or a migration or accepted ADR already on `main` (only its `Status:` line).
- Deleting, skipping or loosening a test to make code pass. `--no-verify`, force pushes, pushes to `main`.
- Guessing what the owner decides (below).

Local and single-repository cloud sessions refuse most of these by hook. Project threads run no hooks: CI is the net there (protected files, drift, format), so keep the rules yourself and run `pnpm format` before the push.

## Building
- Spec → drawings the owner approves, with their API contract → API → screens: `/spec`, `/slice-plan`, `/design-slice`, `/build-slice`; a whole phase: `/run-phase`. No screen or component code without an approved drawing.
- A round of the owner's small changes: `/tweaks`. Schema: `/db-migration`. Route: `/add-endpoint`.
- Cite requirements by ID (`SCH-07`); never renumber them. Edit source with Edit or Write, not the shell.

## Done
Finish in the same turn, without asking, on a branch; stop and report at the first step that fails:
1. The change was seen working: its tests, typecheck and lint of the changed packages, once on the final tree; CI checks the rest (ADR-0071). Nothing green is run again. T0 and hard bugs get what they need.
2. Visible work passed the `critic` before the owner saw it; the tier's reviewers ran and their real findings are fixed.
3. Docs the change made stale are updated; no `.env`, key, dump or stray file is staged.
4. The PR is open against `main` (`## Summary`, `## Test plan`) with Auto-fix, and squash auto-merge unless it is one that waits for the owner. Red CI is fixed on the branch. An open `main-red` issue is fixed first, in its own PR (`docs/process/ci.md`).

## Talking to the owner
- Arabic for every message, question, card and report. Repository content is English; the product UI is Arabic-first (RTL).
- The owner decides scope, business and clinical rules, money, law, privacy, real users, production and what is hard to undo: ask together, once per spec, recommendation first. Decide the rest yourself, record it in the slice file, list it in the report.
- A report: needed from you, changed (PR link), checked, weak or unchecked, next. Outside a Project, end with the next session's first message. Commands for the owner to run are PowerShell with `D:\` paths; run them yourself when you can.
