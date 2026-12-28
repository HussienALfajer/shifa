# ADR-0055: A slice is built straight through, with its tests and checks run once at the end

Status: Accepted (owner, 2026-12-17, OD-239) · Amended by ADR-0071 · Date: 2026-12-17 · Deciders: product owner (with Claude) · Amends: [ADR-0032](0032-slice-size-budget-4000-lines.md) (checkpoints in a large slice's plan) and the per-layer checks of OD-195 ([development workflow](../process/development-workflow.md) §3)

## Context
Since ADR-0032 a large slice names checkpoints in its plan, and since OD-195 `/build-slice` runs each layer's tests and `turbo run typecheck lint --affected` after every layer and commits at each green checkpoint. The red phase also ran the new failing tests and linted them before locking. On top of that the Stop hook ran `verify fast` whenever a turn ended with uncommitted code. In a ~4,000-line slice this meant many test and lint runs of a half-built tree, often failing for code not written yet, and the time went into running and re-running checks rather than building. The owner asked (2026-12-17) that a slice be built in one pass and checked once.

## Decision
- **No build checkpoints.** A slice plan lists its work in order (layers, components) but names no checkpoints; the build does not stop between parts. Checkpoints written in plans before this ADR are read as an order of work only.
- **Tests are still written first**, from the plan, and locked (`.claude/state/locked-tests.txt`, OD-148), but they are not run in a red phase.
- **Checks run once, at the end.** The slice's tests by path, then `pnpm verify` (fast) on the final tree, then the reviewer agents, then CI's full gate (ADR-0033). A failure is fixed and only the failing part re-run, then `verify` once more.
- **The Stop hook stays quiet while a slice is being built:** `/build-slice` creates `.claude/state/building` at the start and deletes it just before the final checks; while it exists the Stop hook does not run `verify` (it replaces the `red-phase` marker).
- **Commits:** one commit (or a few, for a session that must end early) instead of one per layer; if a session must stop before the end, it commits work in progress and writes "Stopped at" so the next session resumes.
- **Unchanged:** owner approvals that are decisions, not checks: a design slice's screen-by-screen review and its checkpoints (ADR-0047, ADR-0053), a component's sheet approved before code (ADR-0040), an ADR approved before the code that depends on it (for example ADR-0054 in A-07-08). The size budget of ADR-0032 stays.

## Consequences
+ The build is not interrupted by test, typecheck and lint runs of an unfinished tree; checks run on finished code once.
+ Fewer Stop-hook runs of `verify` (each up to several minutes) during the build.
− A mistake in an early layer (a contract type, a migration) is found only at the end, so the final fix may touch more files; the end-of-slice `verify` and review catch it before the PR.
− A session that runs out of context mid-slice leaves an unchecked tree; the next session runs the checks once it finishes.

## Alternatives considered
- Keep per-layer checks but drop the commits and "Stopped at" updates: still most of the time spent.
- Keep checkpoints only for T0 slices: the owner chose one rule for every tier.
