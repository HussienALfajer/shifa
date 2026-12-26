# ADR-0066: CI runs the journeys and the web shell's tests in shards, and a docs-only push runs the docs checks

Status: Accepted (owner, 2026-12-25) · Amended by ADR-0068 · Date: 2026-12-25 · Deciders: product owner (with Claude) · Amends: OD-34 (CI in parallel jobs; "every push to main runs everything") and OD-195 (only `@shifa/api` was sharded) in [open decisions](../open-decisions.md) · Relates to: [ADR-0033](0033-pre-pr-fast-verify-ci-full-gate.md) (CI is the full gate)

## Context
A full pull request run went from about 14 minutes (median, 2026-12-23) to 25 (2026-12-25; 30 at the 90th percentile). Two jobs caused it:
- `verify e2e` ran 180 journeys one after another: 25–30 minutes, with a limit of 35.
- `verify node packages` ran more than twenty packages on four cores: 15–19 minutes, most of it `@shifa/web-shell` (2,950 tests).

A push to main also ran everything, although 16 of the last 70 merges changed only `docs/`.

## Decision
- **Journeys:** `verify e2e` is eight parallel jobs, each with its own build and backend and one Playwright shard of whole spec files. Inside a shard the files run one at a time (`workers: 1`, `fullyParallel: false`), because they share platform state (one published voice pack, one platform number). A spec file must therefore not need another file.
- **Web shell:** `@shifa/web-shell` leaves the `node` part for two Vitest shards; its typecheck and lint run once, in the first.
- **Docs-only pushes:** a push to main that changes only `docs/` runs `checks` (`verify docs`), as such a pull request does. One script decides both. It trusts a push only when the new commit's first parent is where main was before; any other push runs everything. `caches` still runs on every push, before repository code. Each commit on main has its own concurrency group, so a docs-only push never replaces a waiting full run.
- **Documents that code reads are code:** `docs/brand/` and two files that `packages/ui` tests parse (`scripts/lib/doc-inputs.mjs`). A script test fails when code starts to read another one.
- **Pull requests into another branch** always run everything, because pointing them at main later starts no new run.
- **The gate is as strict as before:** `verify (full)` fails on any failed, cancelled or wrongly skipped part, and a sharded part passes only when every shard did. Script tests prove that the shards cover every part once.
- A shard's limit is 20 minutes. A shard that comes near it means more shards, not a higher limit.
- `pnpm verify:full` and `pnpm verify:e2e` still run every journey in one go.

## Consequences
+ A full run should take under 15 minutes; `verify ui` and the API shards are the next longest.
+ No test was removed or made weaker, and the required check names stay.
− Eight builds and backends instead of one: about 30 more runner minutes per run (free for a public repository) and nine more jobs at once.
− Playwright balances shards by the number of tests, not by time, so the shards are uneven.
− A new dependency between two spec files shows up as a red shard, or only when a new file moves the borders.
− A docs-only push can make main's newest commit green after a code push that ended red. The red run stays on its own commit; until a scheduled full run of main exists (the next CI change), read the last full run, not the newest one.

## Alternatives considered
- Two Playwright workers in one job: the files would break each other's platform state.
- Four or six shards: about 12 and 9.5 minutes by estimate; setup and build are 4 of them.
- Running CI again when a pull request is edited (to catch a new base): each title edit would cancel the running checks, and jobs skipped by a condition count as passed for the required checks.
- Skipping the push run whenever the merged tree equals the tested one: larger, needs proof that the pull request ran in full; left for later.
