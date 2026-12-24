# Shifa

Multi-tenant clinic platform for Syria (Aleppo, Azaz): clinic web system, super admin, waiting-room display, public booking pages and a Flutter patient app. Status lives in `docs/roadmap.md`, never here.

## Start here
- Docs map: `docs/README.md` · Status: `docs/roadmap.md` · Slice hand-over: `docs/slices/`
- How we work (slice loop, risk tiers, definition of done): `docs/process/development-workflow.md`
- Release 1 scope: `docs/product/scope-release-1.md` · Architecture: `docs/architecture/overview.md`
- Decisions: `docs/adr/README.md` · Open questions: `docs/open-decisions.md`

## Commands
- `pnpm install` — Node 24, pnpm 12 (pinned); refuses packages younger than 24 hours.
- Flutter is pinned in `.fvmrc`: once per machine `dart pub global activate fvm 4.3.2` and `fvm install`. Dart tools run through `node scripts/dart.mjs <dart|flutter> ...`, never a global SDK (`.claude/rules/dart.md`).
- `pnpm env:check` — checks the toolchain and prints each fix; run on a new machine or when tools misbehave.
- `pnpm verify` — packages affected since `origin/main`; once before a PR, at the end of a slice (ADR-0055). `verify:e2e` adds journeys; `verify:full` runs all, as CI does on every PR (docs-only: `verify docs`).
- Read the `verify` summary; full logs are in `.verify/logs/`. One `verify` at a time (a lock refuses a second).
- `pnpm obs:*` (local Grafana + GlitchTip, `docs/process/observability.md`), `pnpm backup:*` (pgBackRest + Garage, restore drill, `docs/process/backup-restore.md`) and `pnpm pdf:*` (Gotenberg, `docs/process/pdf-service.md`) need Docker.
- `pnpm format` — Biome formats; ESLint (type-aware, `tooling/eslint-config`) lints. Files over 400 lines fail lint.
- Script and hook tests: `node scripts/run-script-tests.mjs`.
- Web apps: `pnpm --filter @shifa/clinic-web dev` (5173) and `@shifa/admin-web` (5174), `/api` proxied to the API (`SHIFA_API_URL`, default `http://127.0.0.1:3000`). End-to-end journeys: `pnpm --filter @shifa/e2e e2e` after the build (Docker; `e2e/CLAUDE.md`).
- Database tests need Docker running (Testcontainers, PostgreSQL 18); see `packages/db/CLAUDE.md`. Schema changes: `/db-migration`.

## Slice loop
`/spec` → `/slice-plan` (plan mode, fresh session) → `/build-slice` → `reviewer` agent (+ `security-reviewer` for T0) → PR. One slice per session and per PR. Every PR gets auto-merge and auto-fix (ADR-0028). UI is drawn in the Shifa design project and approved by the owner before it is coded: specs list screens in words; a design slice then researches first and draws every screen before the API, every gap and improvement drawn at once for the owner to keep or drop (ADR-0053), with a screen-to-API contract; API slices deliver that contract and UI code slices come last (ADR-0047); screens use the whole API with all its data, and a missing component is drawn with them, on its own with every state and on its screens, approved or changed there (ADR-0046); tokens and components reach that project from the repository only (ADR-0040). Every new design installs the **Shifa Design System** (find it by name; read its README first) and follows the **Shifa Guide** rules; never another system or an own palette.

## Non-negotiables
- Repository content (code, docs, commit messages) is English. The product UI is Arabic-first (RTL). Reports and every question to the owner (`AskUserQuestion` cards, wrap-up asks and buttons) are in Arabic; code identifiers stay as they are.
- No real patient data anywhere in this repository or the development environment; synthetic data only (`docs/compliance/data-handling.md`).
- This repository is public (ADR-0026): never commit secrets, credentials, production hosts or private notes. `docs/research/archive/2026-11-08-r4-claude-code-method/project_*.md` stay local and git-ignored.
- Do not guess open decisions; ask the owner and record the answer in `docs/open-decisions.md`.
- Requirements are cited by ID (`SCH-07`, `DEN-12`); keep IDs stable. Research is cited as `[RN-xx §section]`.
- `main` changes only through a reviewed PR with green CI.

## Checking effort (ADR-0056)
- Outside a slice: the changed code's tests by path once, then `pnpm verify` once; nothing green re-run, no benchmarks or old-against-new comparisons unless asked. T0 changes and hard-to-reproduce bugs get what they need.
- A round of the owner's small changes: `/tweaks`.
- Before the owner first sees a new or redrawn screen or drawing: the `critic` agent.

## Finishing a task: open the PR at once
When a task's work is done (a spec, a slice, a fix, a docs change), finish it in the same turn; never ask whether to commit, push, open the PR or enable auto-merge and Auto-fix (ADR-0028). Stop and report at the first step that fails.
1. **Branch:** not `main`; name it by type (`feat/`, `fix/`, `chore/`, `docs/`, or the slice ID).
2. **Docs:** update `docs/roadmap.md`, the slice file and every doc the change made stale.
3. **Secrets:** `git status` and `git diff --stat` show no `.env`, key, dump or stray file.
4. **Checks:** `pnpm verify` passes on the final tree; CI's `verify (full)` is the full gate and blocks the merge (ADR-0033). Also run `pnpm verify:full` when the change touches build or boot check, the DB test harness, drift generators, CI or `verify` itself. Docs-only changes: CI runs the checks. In a sandboxed WSL2 session Docker is blocked (OD-24): Docker-backed tests run in CI, so say so in the report.
5. **Review:** for a slice, the `reviewer` agent (+ `security-reviewer` for T0) has run and its blocking findings are fixed.
6. **Commit and PR:** Conventional Commit; `gh pr create --base main` with `## Summary` and `## Test plan`; then enable auto-merge (squash) and Auto-fix. If CI fails, fix the cause on the branch and push.
7. **Report** in Arabic in the format below.

## Reporting
End every substantial task with these sections, in this order:
1. **Needs from you**: blocking decisions, a slice's acceptance steps, or "nothing". When the task opened or merged a PR, end with the cleanup line in a code block, to run after the merge (squash merges need `-D`): `cd D:\shifa; git switch main; git pull --ff-only; git fetch --prune; git branch -D <branch>`
2. **Changed**: what was built or modified, with the PR link.
3. **Verified**: checks run and their results (the `verify` summary, CI).
4. **Found**: issues, risks or follow-ups noticed.
5. **Next step**, always last: the next task (from `docs/roadmap.md` or what this task uncovered), why it comes next and what it needs from the owner; whether it needs a new session (`/clear`) and plan mode; the model and effort to set (`docs/process/development-workflow.md` §7); and the exact first message to send, in its own code block.

## Enforced by hooks (`.claude/hooks/`)
- Edits are refused for generated files, `pnpm-lock.yaml`, `docs/research/archive/`, accepted ADRs on `main` (only the `Status:` line may change; write a superseding ADR), migrations merged to `main` (add a new one) and the slice's locked tests (`.claude/state/locked-tests.txt`; a locked test that must change follows `/build-slice` step 2 without asking, OD-148).
- Shell writes into `apps/`, `packages/`, `tooling/`, `scripts/`, `.claude/` are refused: use Edit/Write so the formatter hook runs. The guard reads command text, so it cannot see `cd apps && echo > x` or `cp`/`node -e` writes: do not use them.
- `--no-verify`, force pushes and pushes to `main` are refused.
- On stop, uncommitted code must pass `verify` (fast) unless `.claude/state/building` exists (`/build-slice`, `/tweaks`).
- Hooks need `node` on the PATH of the shell Claude uses (WSL2: `bash -lc 'command -v node'`; Windows: Git Bash).

## Gotchas
- WSL2 (Ubuntu 26.04, repo in `~/src/shifa`) is primary and sandboxed; setup in `docs/process/wsl2-setup.md`. Windows (`D:\shifa`, Git Bash) is the unsandboxed fallback.
- Cloud sessions (claude.ai/code): `docs/process/cloud-sessions.md`. The setup script turns the Bash sandbox off there (OD-83), so Docker, Testcontainers and Playwright run in the session as in a local terminal; `git commit` and `git push` run outside the sandbox (OD-81), PRs go through the GitHub MCP tools, not `gh`.
- TypeScript stays on 6.0 until typescript-eslint supports 7.