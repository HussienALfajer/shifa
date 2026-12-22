# Development workflow

Status: Accepted (ADR-0025; design-first step added by ADR-0040, screen timing by ADR-0042 and ADR-0047; checking effort, critic and model by ADR-0056) · Last updated: 2026-12-22 · Owner: product owner
Sources: RN-18, RN-20, RN-21, RN-22

How Shifa is built: almost all code is written by Claude Code (Opus 5.6 since ADR-0056) under the owner's direction. This document defines the operating model: risk tiers, the slice loop, verification, review, instruction files and the Claude Code configuration. It is the reference for every session.

## 1. Principles

1. **Harness over prompt.** Rules that must never break are enforced by hooks, permission deny rules, tests and CI — not by prose. If a written rule is ignored twice, it becomes a hook or a test [RN-18 §4.1].
2. **Verify with evidence.** Every change is proven by a check that passes or fails (tests, typecheck, isolation suite, browser run, screenshots). "Done" without evidence is not done. Do not add generic "double-check" wording to prompts; give mechanisms instead [RN-18 §4.5, §4.13].
3. **Spec first.** No feature code without an approved spec that contains acceptance criteria and a verification contract.
4. **Small slices.** One slice per session, one slice per PR, small diffs [RN-18 §4.6].
5. **Independent review.** The session that wrote the code never approves it. A fresh-context reviewer checks it against the spec.
6. **Compounding.** A correction made twice becomes a rule, a skill, a hook or a test.
7. **No real patient data** anywhere in development ([ADR-0023](../adr/README.md), [data handling](../compliance/data-handling.md)).
8. **Design before code, code as the source.** A component or a screen is drawn in the Shifa design project and approved by the owner before it is coded; tokens and components reach that project from the repository only ([ADR-0040](../adr/0040-design-first-in-claude-design-code-as-source.md)). Screens are listed in words in the spec, then drawn in a design slice before the API: research first (the repository's and Claude's own, thorough), then every spec gap answered and every recommended improvement drawn at once with its cost and source, which the owner keeps, drops or changes on the drawing, one screen at a time ([ADR-0053](../adr/0053-design-slice-researched-and-drawn-in-full.md)), with a screen-to-API contract table; the API slices deliver and test that contract, and the UI code slices come last, on the finished API ([ADR-0047](../adr/0047-screens-drawn-before-the-api-with-a-contract.md)); the screens use the whole API with all its data, and a missing component is drawn with them, on its own and on its screens, for the owner to approve or change ([ADR-0046](../adr/0046-full-api-use-and-components-drawn-with-screens.md)). Every new design installs the Shifa Design System and follows the Shifa Guide (`docs/architecture/design-system.md`, "Designing in the project").
9. **Ask, don't guess.** Open questions go to the owner and to [open decisions](../open-decisions.md).

## 2. Risk tiers

Every slice and every PR carries a tier. The tier decides effort level and review depth. Since ADR-0028 every PR gets auto-merge and auto-fix; the Merge column below is the owner's review expectation, not a merge lock.

| Tier | Areas | Effort | Review gate | Merge |
|---|---|---|---|---|
| T0 critical | Auth and sessions, RLS and tenant context, patient data handling, audit log, clinical record integrity (signing, laterality, tooth numbering), money and exchange rates, migrations, permissions, infrastructure | high / xhigh | Reviewer agent + `/security-review` + owner reads every line + isolation suite green | Owner only |
| T1 core | Domain services, API contracts, data access, clinical templates, scheduling engine | medium (high for tricky logic) | Reviewer agent vs spec + owner reads the diff with the spec | Owner |
| T2 peripheral | UI polish, copy, docs, internal tooling, added tests | medium / low | Reviewer agent; owner checks intent and evidence | Auto-merge allowed when CI is green |

## 3. The slice loop

1. **Spec** — run `/spec`. Claude interviews the owner with recommended options, never guesses open questions, and writes `docs/specs/<area>/<id>-<name>.md`: goal, user stories, acceptance criteria, edge cases, money/abuse/privacy considerations, verification contract (exactly how each criterion will be proven), open questions. For a feature with UI, the spec lists each screen in words (purpose, sizes, every state, its data and actions); the screens are drawn, analysed and approved in the design slice that opens the plan, before any API, as working prototypes the owner tests in Play ([ADR-0047](../adr/0047-screens-drawn-before-the-api-with-a-contract.md), [design workflow](../architecture/design-system.md#design-workflow)). Owner approves. A new decision becomes an ADR.
2. **Plan** — fresh session in plan mode; `/slice-plan` writes the plan into the slice files ([docs/slices](../slices/README.md)): layers, files, tests first, risk tier, PR size estimate. For a feature with UI the order is design slice → API slices → UI code slices; after the drawings are approved the plan is re-estimated and the owner sees the final slice count before building (ADR-0047). Owner approves. For T0, a second session critiques the plan.
3. **Build** — `/build-slice`: tests written first and locked, then the whole slice built straight through in the plan's order (contracts → db → API → web → Flutter → end-to-end), with no checks or commits between layers; at the end the slice's tests by path, then `verify` (fast) on the final tree ([ADR-0055](../adr/0055-slice-built-straight-through-checks-at-the-end.md), OD-239).
4. **Verify** — `verify` green locally (fast; full as well when the slice touches build or boot check, the DB test harness, drift generators, CI or `verify` itself) and CI's full `verify` green ([ADR-0033](../adr/0033-pre-pr-fast-verify-ci-full-gate.md)), isolation suite, browser verification of UI against the real backend (not mocks) with the screenshot compared to the approved drawing, Flutter widget/golden tests. Paste the commands and their summarised output as evidence in the slice file.
5. **Review** — reviewer agent against the spec ("correctness only, skip style"); `/code-review`; `/security-review` for T0. Fix real findings; write non-blocking findings to `docs/backlog.md`. Work the owner will look at (a design slice's drawings, a UI slice's screenshots, a component sheet) goes to the `critic` agent before it is shown: fresh context, the rendered result, at most ten findings, two rounds at most ([ADR-0056](../adr/0056-checking-effort-critic-and-opus-5-6.md)).
6. **PR** — one slice, linked spec and slice file, evidence, agent-written description checked by the owner. Merge per tier.
7. **Close** — update the slice file (status, "stopped at", evidence), update [roadmap](../roadmap.md) status, apply the compounding rule, end the session with the owner report (§9).

## 4. Definition of done

- [ ] Every acceptance criterion in the spec is met and proven by the evidence listed in the verification contract.
- [ ] Fast `verify` green locally (full too for the paths in ADR-0033); CI's full `verify` green; no new lint suppressions without a written reason.
- [ ] Tenant isolation, permission matrix and architecture tests green.
- [ ] UI: built from an owner-approved design sheet (components) or screen drawing (features, approved in the design slice with its analysis and contract) and matching it (ADR-0040, ADR-0047); every contract row the slice owns is delivered and proven by a contract test; Arabic RTL checked, keyboard and screen-reader basics, offline behaviour where specified, screenshots attached.
- [ ] No real patient data, secrets or production identifiers in code, fixtures, logs or screenshots.
- [ ] Docs updated where behaviour changed (spec, domain doc, ADR via a new ADR); nothing documented that the code already shows.
- [ ] PR within size budget; slice file and roadmap updated.

## 5. Verification

- `verify` has three modes: **fast** (affected packages, cached; once before a PR and in the Stop hook; no e2e journeys unless `pnpm verify:e2e`) and **full** (CI on every PR, the merge gate; locally before a PR only for the paths in [ADR-0033](../adr/0033-pre-pr-fast-verify-ci-full-gate.md)). Both print a short summary and keep full logs on disk. It exists before the first feature [RN-20, RN-21]. An all-green fast or full run records the tree (`scripts/lib/green-tree.mjs`), so the Stop hook skips a tree that already passed; the record leaves out the slice's bookkeeping (`docs/slices/`, the roadmap, the backlog, open decisions), so updating them after a green run triggers nothing. "Affected" means since the branch left main: the newest merge base of HEAD with `origin/main` (fetched by fast `verify`) and the local `main` (`scripts/lib/base-ref.mjs`), because a cloud session's local `main` can be many merged slices behind and then turned every fast run into a full one (2026-12-12: 40 packages affected on a branch with no change). The reviewer agents diff against `origin/main` for the same reason. A third mode, **docs**, runs only the steps that read docs and repository scripts; CI uses it for pull requests that change nothing outside `docs/` (pushes to `main` always run full). Steps run in parallel unless they share a resource; `scripts/lib/verify-steps.mjs` lists which wait for which and why (pub-get before drift and the Turborepo step, the Turborepo step before build, build before boot). The summary keeps the step order; with parallel steps the times overlap, so they do not add up to the wall time. In fast mode, the script tests that start Docker containers run only when a file they cover changed since `main` (`scripts/lib/script-tests.mjs`, OD-32); full mode and CI run all of them. CI runs `verify` as parallel jobs: `verify docs` and `verify full --part node|dart|build|ui|e2e|api-1|api-2|api-3`, which together run every full step (`@shifa/api`'s Vitest suite in three shards, its typecheck and lint in the first; OD-195); the required check `verify (full)` is a final job that passes only when every part did (OD-34). CI restores no Turborepo cache.
- Spike packages (`spikes/`) are typechecked and linted in `verify`; their test suites are `test:spike` scripts run by the spike's manual workflow, not by `verify` or PR CI (OD-31).
- Each DB test run has its own containers and the guard admits only those; up to three runs per worktree at once (`DB_TEST_SLOTS`, OD-33); per-worker test databases; fixed clocks in tests.
- End-to-end: typed, per-feature mocks for UI tests are allowed, but every critical path (booking, queue, payment, signing a note) also has a smoke test against the real backend [RN-21]. The journeys live in `e2e/` (`@shifa/e2e`, slice A-01-06): Playwright's Chromium against the built API on a harness database (PostgreSQL 18 in Testcontainers, so Docker must run) and `vite preview` of the built apps, seeded through the platform path with synthetic people. Run them with `pnpm --filter @shifa/e2e e2e` after `pnpm exec turbo run build --filter=@shifa/e2e...`, or through `verify`: the `e2e` step runs in full mode after the build (CI job `verify e2e`) and, with `pnpm verify:e2e` (fast mode plus `--e2e`, OD-195), only when Turborepo's `--affected` reaches `@shifa/e2e`, that is when `e2e/` or anything it depends on changed: the apps, the web shell, the API and their packages (`ui`, `i18n`, `db`, `contracts`, `testing`, `tokens`, `api-client-ts`) (`scripts/lib/e2e.mjs`). Plain `pnpm verify` leaves the journeys to CI: they took minutes on almost every code change, competed with the DB tests for the machine and failed under that load. Fast mode also skips tests too slow for the inner loop (`SHIFA_SKIP_SLOW_TESTS=1`, set only by `verify fast`, so every other run keeps them): today A-03's search benchmark in `apps/api`. `E2E_TRACE=1` keeps a trace of each failed journey in `e2e/test-results/` (CI uploads it on failure; it holds the synthetic setup tokens and cookies of a throwaway backend, an accepted exception).
- Clinical calculations (CAL, RUST, EDD, currency conversion and rounding) have table-driven unit tests with worked examples from the domain docs.
- Generated code (API clients, token outputs) is checked for drift, never edited by hand. `node scripts/check-drift.mjs` (the `drift` step of `verify`) re-runs every generator registered in `scripts/drift.config.mjs` and names each stale, missing or extra file; `--fix` regenerates fixable outputs. A slow check can opt in to the drift cache (`cacheInputs`, `scripts/lib/drift-cache.mjs`): when its inputs, its generator source and its committed outputs hash to the key recorded after its last clean run, it reports `CLEAN (cached)` without regenerating (the Dart client: about 50 s). The cache is local only: markers live in git-ignored `.verify/drift-cache/`, are never read in CI or when a branch tracks files under `.verify/`, and `--fix` or `--no-cache` always regenerate. Migrations are checked the same way (schema vs latest snapshot, folder names and order) but never regenerated.

## 6. Pull requests

- Size budget: about 4,000 hand-written lines (generated files excluded; raised from 1,000 by the owner on 2026-11-15, [ADR-0032](../adr/0032-slice-size-budget-4000-lines.md)); CI warns above it but never fails: the owner removed the hard limit on 2026-11-09 (`scripts/check-pr-size.mjs`; lockfiles, binaries and `linguist-generated` files are not counted). Split specs by sub-feature, not only by backend/frontend [RN-20].
- Squash-merge one slice per PR; conventional commit title; branches deleted after merge; worktrees pruned weekly.
- No deploy-only or bookkeeping PRs: deployment logs and status live outside feature PRs.

## 7. Working with Claude Code

**Models and effort** [RN-18 §4.13]
- Opus 5.6 at `medium` for most work; `high`/`xhigh` for T0 and for schema changes; `max` only for dedicated security hunts. Effort levels do not carry over between models: try `low` on T2 work the owner reads in full (ADR-0056).
- Opus 5.6 checks more by default, so the amount is stated (`CLAUDE.md`, "Checking effort"): outside a slice the changed code's tests by path and `verify` once, nothing green re-run; a round of the owner's small changes goes through `/tweaks`, checked once at its end.
- Give the whole problem and how the result is judged (a failing test, a number to beat, the drawing to match), not the steps. Attach or open the drawing or screenshot instead of describing it; when a requirement changes, say what stays as it was.
- Checker agent on Haiku 5.5. Do not write "think harder" or "keep going"; give a check and use `/goal` or the Stop hook for long runs.

**Context hygiene**
- One slice per session; `/clear` between slices; compact between layers when a session grows; never paste whole logs (use `verify` summaries).
- Use subagents for independent review and noisy exploration, not to "think better". Cap delegation.
- Track context size; vertex-hub's median of ~249k tokens per call is the anti-example [RN-21].

**Parallel work**
- 2–3 sessions in separate git worktrees on independent slices. Schema and API-contract changes are serialised (one at a time).
- `/batch` or workflows only for mechanical fan-out, after a small trial.

**Unattended runs**
- Only with an approved spec, a `/goal` or Stop-hook check, sandboxed permissions, turn/budget limits, and output as a PR.

## 8. Instruction files

| File | Budget | Contains |
|---|---|---|
| `CLAUDE.md` (root) | ≤ 8 KB | Commands, non-negotiables, where decisions live, gotchas |
| `apps/*/CLAUDE.md`, `packages/*/CLAUDE.md` | ≤ 4 KB each | The pattern to copy, exact test command, package-specific gotchas |
| `.claude/rules/*.md` (path-scoped) | ≤ 3 KB each | Rules for migrations, RLS, patient data, logging, RTL, money, Flutter |
| Skills (`.claude/skills/*/SKILL.md`) | Short entry + linked files | Procedures used sometimes |

Rules:
- Write only what the code does not show. No architecture essays, no status, no history, no ALL-CAPS emphasis [RN-18 §4.3, §4.14].
- State each rule once and point to it; repetition is a signal to move it into a hook [RN-21].
- CI checks the byte budgets. Run `/doctor prompt-audit` weekly and after every model release.
- `AGENTS.md` is added only if another agent (for example Codex) joins; then `CLAUDE.md` imports it.

## 9. Session protocol

- **Start:** read [roadmap](../roadmap.md) and the slice file; check `git status` and the branch; restate the goal and the tier.
- **During:** build straight through (ADR-0055); a session that must end early commits its work in progress and writes the slice file's "stopped at" line.
- **End:** update the slice file and roadmap; open the PR at once and report to the owner **in Arabic** in the format of `CLAUDE.md` ("Finishing a task", "Reporting"): needs from you (with the branch cleanup line), changed, verified, found, next step (first message, model and effort).

## 10. Claude Code configuration (built in Phase 0.2)

- **Plan (OD-06, closed 2026-11-08):** the owner's standard Anthropic plan, no HIPAA-style configuration; this holds only while no real patient data enters development ([ADR-0023](../adr/README.md)).
- **Settings** (`.claude/settings.json`, built in slice 0.2-03): model `claude-opus-5-6` (ADR-0056); `effortLevel` medium; no deny or ask rules, every built-in tool allowed, secret files included ([ADR-0028](../adr/0028-allow-all-permissions-and-auto-merge.md)). The permission mode is the developer's choice in their own settings or the app ([ADR-0027](../adr/0027-owner-chooses-permission-mode.md)): `auto` is recommended, `bypassPermissions` is allowed; Claude itself never starts a session that skips permissions. Claude Code ignores `defaultMode` in project settings, so it lives in `~/.claude/settings.json`.- **Hooks:**
  - after edits: formatter (Biome/Prettier, `dart format`);
  - before edits: block generated files, applied migrations, locked tests during implementation, env files;
  - Bash guard: block shell writes into source folders (shell edits bypassed formatting in past projects) [RN-21];
  - Stop: fast `verify` of affected packages, skipped while a slice is being built (`.claude/state/building`, ADR-0055);
  - session end: warn about uncommitted work.
- **Agents:** `reviewer` (Opus, high, fresh context, healthcare checklist: patient data in logs, tenant scoping, audit of reads, consent, money and rounding, laterality); `checker` (Haiku, runs checks only); `security-reviewer` (T0); `critic` (Opus, high, fresh context, judges the rendered drawing or screen before the owner sees it, ADR-0056).
- **Skills:** `/spec`, `/slice-plan`, `/build-slice`, `/db-migration` (expand → migrate → contract; refuses destructive changes), `/rls-policy`, `/add-endpoint`, `/ui-component`, `/flutter-screen`, `/audit-phase`, `/release` (user-invoked only); `/tweaks` (a round of the owner's small changes, checked once at its end, ADR-0056).
- **Plugins and MCP:** TypeScript LSP; official Flutter plugin and Dart MCP server (rules copied into the Flutter app's CLAUDE.md); the Design System and Design artifact types in Claude, synced by `pnpm design-system:build` and a publish (`docs/process/ui-screenshots.md`; ADR-0040; no Figma, OD-19); browser automation for `/verify`.
- **Environment:** WSL2 with Ubuntu 26.04 is primary, repository in `~/src/shifa` ([setup guide](wsl2-setup.md)); sandbox on with an exact-domain network allowlist. `pnpm env:check` shows what is ready. Windows (`D:\shifa`) is the unsandboxed fallback: the sandbox does not run on native Windows, the hooks still apply.
- **Hook policy** lives in `.claude/hooks/lib/policy.mjs` with unit tests in `scripts/test/claude-hooks.test.mjs`; guards fail closed when they cannot read the tool event.

## 11. Documentation rules

- Repository content is English; the product UI is Arabic-first; the owner is addressed in Arabic.
- [Research archive](../research/README.md) is read-only evidence. ADRs are immutable once accepted; changes come as superseding ADRs.
- Specs are updated when behaviour changes; domain docs hold requirements; the roadmap holds status; slice files hold hand-over. Nothing else holds status.
- Delete stale docs rather than leaving them wrong.

## 12. Cadence

- **Per phase:** audit with parallel read-only reviewers (`/audit-phase`) and an owner walkthrough of the real app before the next phase starts [RN-20].
- **Before first production deploy:** dual independent audit.
- **Weekly:** prune instructions, review backlog and roadmap, read a few session transcripts.
- **After each model or Claude Code release:** re-run a set of golden tasks from this repo; remove scaffolding the new model no longer needs.

## 13. Anti-patterns seen in the owner's earlier projects

| Anti-pattern | Seen in | Countermeasure here |
|---|---|---|
| Verification tooling added late (hours lost to repeated full runs) | vertex-digital, vertex-hub | `verify` and guard in Phase 0.2 |
| Instruction files of 186–206 KB mixing rules, status and history | vertex-digital, fox-drop | Byte budgets checked by CI |
| One shared task file growing to 64 KB | fox-drop, vertex-hub | One slice file per slice; roadmap holds status |
| Very large PRs (10% over 5,500 lines) | vertex-digital | PR size budget |
| Late discovery (523 issues in a final audit) | vertex-digital | Per-phase audits, backlog for non-blocking findings |
| Mock-only end-to-end tests hiding the biggest rework | vertex-hub | Real-backend smoke tests on critical paths |
| Shell edits bypassing the format hook | vertex-hub | Bash guard on source folders |
| Permissions widened over time for speed | earlier projects | Hooks and deny rules stay on in every permission mode, including `bypassPermissions` (ADR-0027) |
| Auto-merge with no human review | fox-drop | Tiered merge rights |
| Heavy generated Dart client from unnamed schemas | fox-drop | Named Zod schemas, precise nullability, lighter generator (ADR-0013) |
