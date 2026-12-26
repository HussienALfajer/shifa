# Development workflow

Status: Accepted (ADR-0025, as changed by ADR-0040, 0047, 0055, 0056 and [0067](../adr/0067-real-gates-larger-slices-and-one-card-approval.md)) · Last updated: 2026-12-26 · Owner: product owner

How Shifa is built: Claude writes almost all the code under the owner's direction. This page holds the current rules; the reasons and the history are in the ADRs, the steps in the skills.

## 1. Principles

1. **Harness over prompt.** A rule that must never break is held by a test, CI or a hook, not by prose. Hooks do not run in Project threads, so what matters is also checked in CI. A written rule ignored twice becomes a check.
2. **Evidence.** "Done" means a check that can fail has passed: a test, the isolation suite, the app seen working.
3. **Spec first, design before code.** No feature code without an approved spec. No screen or component code without a drawing the owner approved ([ADR-0040](../adr/0040-design-first-in-claude-design-code-as-source.md)); drawings and their API contract come before the API ([ADR-0047](../adr/0047-screens-drawn-before-the-api-with-a-contract.md)).
4. **Independent review.** The session that wrote the code never approves it.
5. **No real patient data** in development ([ADR-0023](../adr/0023-no-real-patient-data-in-dev.md), [data handling](../compliance/data-handling.md)).

## 2. Risk tiers

Every slice and pull request carries a tier, the highest that applies. It sets the review, not a promise that the owner reads the code.

| Tier | A change to | Review before the PR | Effort |
|---|---|---|---|
| T0 | authentication or sessions; RLS or tenant context; the database guards of clinical or money records; permission keys; public unauthenticated routes; patient data stored on a device; a destructive migration; branch protection or workflow permissions; a gate or a protection made weaker | `reviewer` and `security-reviewer` | high |
| T1 | anything else with behaviour: services, contracts, additive migrations, screens on an existing API; CI and `verify` steps, hooks, review agents and the rules they enforce; `CLAUDE.md`, `REVIEW.md`, this section and the [Project instructions](project-instructions.md) | `reviewer` | medium |
| T2 | copy, other docs, styling, other internal tooling, added tests | none; CI | medium or low |

- **Second look (T0).** When a blocking, high or medium finding was fixed, the same reviewer looks at the fix commits only (`git diff <reviewed sha>..HEAD`), two rounds at most. The slice file records both shas.
- **Visible work**, whatever the tier, passes the `critic` agent before the owner first sees it, two rounds at most ([ADR-0056](../adr/0056-checking-effort-critic-and-opus-5-6.md)).
- **What waits for the owner.** These pull requests are opened without auto-merge, with a five-line risk summary in Arabic (what can go wrong for a clinic, what cannot be undone, how to go back):
  1. a migration that deletes or rewrites data;
  2. a change to the permission model;
  3. a change to branch protection or workflow permissions;
  4. an exception to the protected files, or a change that weakens that check or shortens this list ([verify.md](verify.md));
  5. starting just before the first real patient or production credential (not yet): sign-in, money and clinic isolation.

## 3. The slice loop

1. **Spec** (`/spec`): the owner is interviewed once; the spec holds testable criteria, the proof of each, and the screens in words.
2. **Plan** (`/slice-plan`): slices in the order design → API → screens, each a feature part the owner can accept.
3. **Design** (`/design-slice`): the drawings and the screen-to-API contract, approved on one card per checkpoint.
4. **Build** (`/build-slice`): tests first and locked, the whole slice straight through, checks once at the end ([ADR-0055](../adr/0055-slice-built-straight-through-checks-at-the-end.md)).
5. **Review** by tier (§2) against [REVIEW.md](../../REVIEW.md). Real findings are fixed; a non-blocking one that takes under about 20 lines is fixed too, otherwise it goes to the backlog with its severity and the moment to do it; one with no realistic harm is dropped.
6. **PR**, then the next slice. A whole phase runs this way without the owner starting each step: `/run-phase`.

## 4. Definition of done

- [ ] Every criterion and contract row the slice owns is met and proven as the spec's verification contract says.
- [ ] `pnpm verify` is green on the final tree; CI's `verify (full)` blocks the merge. No new lint suppression without a written reason.
- [ ] Tenant isolation, permission matrix and architecture tests are green.
- [ ] UI: seen against the real backend and compared with the approved drawing; Arabic RTL, keyboard, screen-reader basics, and offline where specified.
- [ ] No real patient data, secret or production identifier in code, fixtures, logs or pictures.
- [ ] The slice file has its status, decisions, evidence and review shas; docs the change made stale are updated.

## 5. Verification

- Before a PR: the changed tests by path, then `pnpm verify` (fast), once. Also `pnpm verify:full` when the change touches the build or boot check, the database test harness, the drift generators, CI or `verify` itself ([ADR-0033](../adr/0033-pre-pr-fast-verify-ci-full-gate.md)); `pnpm verify:e2e` when it adds or changes a journey. A docs-only change is checked by CI (`verify docs`).
- **Red then green on the same commit is a bug until its cause is proven**: the rule is in `/build-slice`. No retries in Playwright or Vitest.
- Critical paths (booking, queue, payment, signing a note) have a journey against the real backend; clinical and money calculations have table-driven tests with examples from the domain docs.
- How the modes, parts, caches and journeys work: [verify.md](verify.md).

## 6. Pull requests

- One slice, one PR, usually 5,000 to 8,000 hand-written lines. Above 8,000 the plan names the parts and each reviewer runs once per part. CI warns above 8,000 and never fails (`scripts/check-pr-size.mjs`; generated files, lockfiles and binaries are not counted).
- A pull request that adds or changes a screen has this line under `## Test plan`: `Screens: <link to the run's e2e-screens artifacts>, compared with <drawing>, differences: <none, or each with its reason>`.
- Squash merge, conventional commit title. No PR only to record a CI result or a status: evidence that arrives late goes in the PR description.
- A slice PR edits its own slice file and adds `docs/backlog/from-<slice-id>.md` when it leaves something. It does not edit the roadmap or other shared bookkeeping, except to remove or move a line it closes, or to add a question for the owner.
- Conflict in a generated file: take main's copy and run the generator; never merge it by hand.

## 7. Working with Claude Code

- Opus 5.6 at medium; high for T0 and schema changes; `max` only for a dedicated security hunt. In a Project, model and effort come from the Project's settings ([cloud sessions](cloud-sessions.md)).
- Give the whole problem and how the result is judged, not the steps.
- At most three slices at once, on independent areas; schema and contract changes one at a time; never a branch from another slice's unmerged branch.
- Subagents are for independent review and noisy searches. Read `verify` summaries, not whole logs.

## 8. Instruction files

| File | Budget | Contains |
|---|---|---|
| `CLAUDE.md` (root) | 4 KB | What every session needs: where things are, commands, never, done, how to talk to the owner |
| Nested `CLAUDE.md` | 4 KB | The package's rules, traps and test commands |
| `.claude/rules/*.md` | 3 KB | Rules for paths: API, database, Dart, patient data |
| `.claude/skills/*/SKILL.md` | 4 KB | One procedure: goal, order, limits, what proves it |
| `REVIEW.md` | 5 KB | The checklist both review agents share |
| `docs/open-decisions.md` | 30 KB | Questions that wait for the owner, active only |

- One rule, one home; everywhere else links to it. API rules live in `.claude/rules/api.md`, schema rules in `.claude/rules/db.md`, component rules in `packages/ui/CLAUDE.md`.
- Nested files hold rules and traps, never a list of what exists or which slice added it.
- Write only what the code does not show: no status, no history. `scripts/check-instruction-size.mjs` checks the budgets.

## 9. Session protocol

- **Start:** read the slice file and its spec, not the whole roadmap; check the branch.
- **Early end:** commit the work in progress and write "Stopped at" in the slice file, saying what was not checked.
- **End:** as `CLAUDE.md` says ("Done", "Talking to the owner").

## 10. Claude Code configuration

- `.claude/settings.json`: model, effort, hooks and the WSL2 sandbox. No deny or ask rules ([ADR-0028](../adr/0028-allow-all-permissions-and-auto-merge.md)); the permission mode is the owner's choice, and Claude never starts a session that skips permissions ([ADR-0027](../adr/0027-owner-chooses-permission-mode.md)).
- Hooks (`.claude/hooks/`, policy in `lib/policy.mjs`): format after an edit, refuse the edits and commands `CLAUDE.md` lists under "Never", run `verify` on stop unless `.claude/state/building` exists. They need `node` on the shell's PATH. Where they do not run: [cloud sessions](cloud-sessions.md).
- The standard Anthropic plan is enough while no real patient data enters development (OD-06).

## 11. Documentation rules

- Repository content is English; the product UI is Arabic-first.
- One home per kind of information ([docs map](../README.md)): specs and domain docs hold behaviour, ADRs hold decisions and are never rewritten, a slice's status is only in its slice file (`node scripts/roadmap-status.mjs` prints the table).
- Decisions Claude takes inside a slice go under "Decisions" in the slice file; only questions for the owner go to [open decisions](../open-decisions.md).
- Delete a stale statement rather than leaving it wrong. The [research archive](../research/README.md) is read-only.

## 12. Cadence

- **Per spec, in a phase of several:** `/audit-phase` on that spec when its last slice is merged.
- **Per phase:** `/audit-phase`, then the owner's walkthrough of the real app; the next phase starts after both.
- **Before the first production deploy:** two independent audits ([release blockers](../release-blockers.md)).
