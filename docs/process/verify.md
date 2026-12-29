# How `verify` works

Status: Living · Last updated: 2026-12-28 · Owner: product owner
Sources: ADR-0033, ADR-0055, ADR-0066, ADR-0068, ADR-0071, OD-30 to OD-34, OD-195, [workflow §5](development-workflow.md#5-verification)

Purpose: the internals of `pnpm verify`, for work on the checks themselves or when one behaves oddly. When to run what is in the workflow, §5.

## Modes

| Command | Runs | Used |
|---|---|---|
| `pnpm verify` (fast) | Repository checks, drift, and typecheck, lint and tests of the packages affected since main; no build, no browser | The Stop hook of local sessions; by hand when wanted, not required before a PR |
| `pnpm verify:e2e` | Fast, plus the journeys when `e2e/` or something it depends on changed | When a journey changes |
| `pnpm verify:full` | Every step, no Turborepo cache | CI on every PR, on a push to main that its PR did not prove, and at night, as parallel jobs ([what runs when](ci.md)) |
| `node scripts/verify.mjs docs` | Repository checks only (format, instruction sizes, protected files, root lint, script tests, file length) | CI on a PR or a push to main that changes only `docs/`; documents that code reads (`scripts/lib/doc-inputs.mjs`) count as code |

- Each prints a short summary; full logs are in `.verify/logs/`. One run at a time in a worktree: a lock refuses the second.
- **One heavy check at a time on a computer**, across worktrees and the owner's other projects: `fast` and `full` wait their turn, up to 30 minutes, then run anyway (`scripts/lib/machine-queue.mjs`). The Stop hook skips its check instead of waiting. `docs`, CI and tests run by path never wait.
- **Affected** means since the branch left main: the newest merge base of HEAD with `origin/main` (fetched first) and the local `main`, which can be far behind in a cloud session (`scripts/lib/base-ref.mjs`). Review agents diff against `origin/main` for the same reason.
- **Steps** run in parallel unless they share a resource; `scripts/lib/verify-steps.mjs` says which waits for which and why. Times overlap, so they do not add up.
- **Green tree:** an all-green fast or full run records the tree (`scripts/lib/green-tree.mjs`), and the Stop hook skips a tree that already passed. The slice's bookkeeping is left out of the record.
- **Fast leaves out** the script tests that start containers, unless a file they cover changed (`scripts/lib/script-tests.mjs`, OD-32), and tests too slow for the inner loop (`SHIFA_SKIP_SLOW_TESTS=1`).
- **CI** splits full into the parts of `scripts/lib/verify-steps.mjs` (OD-34, OD-195): the API tests in five shards dealt by time, the web shell in two, the journeys in eight, each with its own backend (ADR-0066, ADR-0068). `ui` runs the component tests, `ui-shots` the screenshots. The required check `verify (full)` passes only when every part did. No job restores a Turborepo cache.

- **CI covers all of fast.** Every step of fast is also in full, unfiltered, so a session that ran only its own tests loses no check, only time when one fails (ADR-0071). After a change to the build, the boot check, the database test harness, a drift generator, CI or `verify` itself, run its script tests by path or its part: `node scripts/verify.mjs full --part <name>`.

## Protected files

`scripts/check-protected-files.mjs` fails when the change against main modifies or deletes a merged migration, a file of `docs/research/archive/`, or an accepted ADR beyond its `Status:` line. The edit hook refuses the same edits earlier, but not in Project threads. In CI it compares with the first parent of HEAD, so its job checks out two commits, and it fails on a pull request into any branch but `main`: pointing that one at `main` later would start no new run.

An ADR is fixed in every status but `Proposed`, and never goes back to it.

**A legitimate exception** (a secret or private note in the archive, a revert) is one entry in `EXCEPTIONS` of `scripts/lib/protected-files.mjs`: the exact path and the reason, in the same pull request as the change. The check prints each exception it used. It counts only in the pull request that adds it, which waits for the owner ([workflow §2](development-workflow.md)). Git history keeps what was removed: a leaked secret is replaced first.

## Drift

`node scripts/check-drift.mjs` re-runs every generator of `scripts/drift.config.mjs` and names each stale, missing or extra file.
- `--fix` regenerates; `--full` adds the slow checks (the Dart client). After a contract, token or text change use `--full --fix`.
- A slow check can use the drift cache (`scripts/lib/drift-cache.mjs`): local only, git-ignored under `.verify/`, never read in CI; `--fix` and `--no-cache` ignore it.
- Migrations are checked against the schema and for folder order, and are never regenerated.

## Tests with a database

Each run has its own containers, and the guard admits only those. Up to three runs per worktree at once (`DB_TEST_SLOTS`, OD-33); each worker has its own database; clocks are fixed.

## Journeys

- `e2e/` (`@shifa/e2e`) drives Chromium against the built API on a harness database and the built web apps, with synthetic people. By hand: `pnpm exec turbo run build --filter=@shifa/e2e...`, then `pnpm --filter @shifa/e2e e2e`.
- Plain `pnpm verify` leaves them to CI: they take minutes and compete with the database tests for the machine.
- `E2E_TRACE=1` keeps a trace of each failed journey in `e2e/test-results/`; CI uploads it. It holds the tokens and cookies of a throwaway backend, an accepted exception.
- `E2E_SHOTS=<folder outside any repository>` keeps a picture of every screen the journeys look at; CI uploads them as `e2e-screens-<shard>`, for 7 days ([comparing them with the drawings](ui-screenshots.md#screens-against-the-drawings)).

## Spikes

`spikes/` is typechecked and linted; its suites are `test:spike` scripts run by the spike's manual workflow (OD-31).
