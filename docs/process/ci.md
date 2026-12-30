# CI: what runs when, and what to do on red

Status: Living · Last updated: 2026-12-30 · Owner: product owner

Decisions: [ADR-0033](../adr/0033-pre-pr-fast-verify-ci-full-gate.md), [ADR-0066](../adr/0066-ci-shards-and-docs-only-pushes.md), [ADR-0068](../adr/0068-proven-pushes-and-nightly-run.md). Jobs: `.github/workflows/ci.yml`; parts: `scripts/lib/verify-steps.mjs`.

## What runs when
| Event | Runs | Mode |
|---|---|---|
| Pull request into main that changes only documents | `verify docs` | docs |
| Any other pull request into main | every part; the Android build only when something that goes into it changed | full |
| Push to main, documents only | `verify docs` | docs |
| Push to main whose tree the pull request passed in full | `verify docs`; the Android build if the pull request left it out | proven |
| Any other push to main (a CI change, any doubt) | every part | full |
| Every night at 22:37 UTC, if main changed since the last green night; or by hand | everything three times in a row, with the speed targets | full |

A pull request into another branch runs every part and always fails in `verify checks`: point it at main, then push.

Documents are the files under `docs/`, except those that code reads (`scripts/lib/doc-inputs.mjs`).

The secret scan, the dependency audit and the workflow lint run on every pull request and every push. The required check is always `verify (full)`. The log of the `verify proof` job gives the reason in one line: `proven: run … of #… passed in full on this tree` or `full: <why>`.

## When a pull request is red
1. Open the failed job and read `Show verify logs`; the traces of a failed journey and the screenshot differences are artifacts of the run.
2. Fix the cause on the branch and push. Run the same part on your machine with `node scripts/verify.mjs full --part <name>`: `ui` and `ui-shots` are two parts.
3. Red and then green on the same commit is a bug until its cause is proven, not a reason to run it again.

## When main is red
One issue with the label `main-red` is open for as long as main is red. `main-health.yml` writes it and closes it; do not edit or close it by hand. Fix the cause in a pull request of its own, before other work.

**How to read it.** Each line is a job that failed and that no later run has passed, with a link to the run and the commit.
- **Pushes to main:** a full or proven push that is green clears it. A docs-only push clears only what it ran.
- **Nightly:** only a green nightly run clears it; a red one clears nothing of another night. After the fix is merged, start one by hand (Actions, Nightly, Run workflow) or wait for the night.

| In the nightly part | It probably means |
|---|---|
| failed in one repeat of three | an unstable test, or a real bug that depends on timing: read the log, name the cause |
| `net::ERR_NETWORK_CHANGED` in a browser test | a container started or stopped beside the browser: keep the two apart (`BROWSER_PACKAGE` in `scripts/lib/verify-steps.mjs`) or answer the page with `page.route` |
| failed in all three | broken by date, hour or something outside the repository (a new advisory in `dependency audit`), or a change since the last green night |
| `year-speed` or `search-bench` in one repeat | most likely a slow runner; compare the times printed in the other two |
| `year-speed` or `search-bench` in all three | the query became slower: compare its plan with the last green night |
| `nightly needed` | GitHub did not answer; everything ran all the same |

## When a job becomes slow
A job near its time limit needs more shards or a faster file, never a higher limit or fewer tests. For the API, update the seconds of the slowest files in `apps/api/vitest.sequencer.ts`.

## What to know
- GitHub stops scheduled workflows in a public repository after 60 days without activity, and may start them late. If no nightly run appears for a week in which main changed, start one by hand.
- Nothing here runs again by itself after a failure. "Re-run failed jobs" on a push or a nightly run also updates the issue, which stays open until that run has ended.
- A red `Main health` run means that the issue may be out of date: run it again.
- To hold the reports and the search to their times on your machine, run their test files as usual: only CI turns the limits off.
