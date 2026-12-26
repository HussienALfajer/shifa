# ADR-0068: A push to main does not repeat the checks its pull request already passed on the same tree, and a nightly run repeats them all

Status: Accepted (owner, 2026-12-25, [OD-301](../decisions/closed-a-09-on.md)) · Date: 2026-12-25 · Deciders: product owner (with Claude) · Amends: [OD-34](../decisions/closed-0-x.md) ("every push to main runs everything"), [OD-195](../decisions/closed-a-05-to-08.md) (three API shards; the slow benchmarks' times in full mode), [ADR-0033](0033-pre-pr-fast-verify-ci-full-gate.md) (what runs after the merge) and [ADR-0066](0066-ci-shards-and-docs-only-pushes.md) (the third way a push may run, and the parts)

## Context
- Main accepts only squash merges of pull requests that are up to date with it. So the tree a merge puts on main is the tree its pull request tested: 200 of the last 200 merges. The push still ran everything again: 71 runs and 1,264 minutes of waiting in the week from 2026-12-19, 38 % of all runner minutes.
- 15 of those 71 runs were red. Most were unstable tests, found only because the tests ran a second time. Nobody watched main, and 18 merges landed on a red one.
- After ADR-0066 the longest jobs of a pull request are the slowest API shard (up to 14.5 minutes) and `verify ui` (up to 13.4). One red run on main and one on a pull request came only from the 6 s limit of the yearly report on a slow runner.

## Decision
**1. Proven pushes.** On a push that is not docs-only, the `proof` job asks GitHub whether the pull request's own run passed every part on this very tree. If so the parts are skipped (`mode=proven`). `checks`, the secret scan, the dependency audit and the workflow lint still run on every push. The proof (`scripts/lib/ci-proven.mjs`) needs all of these:
- The pushed commit has one parent, and that is where main was before the push; main was not rewritten.
- Exactly one merged pull request of this repository made that commit. Its head contains the old main, and its tree equals the pushed tree.
- Every pull request that ever used that branch had main as its base and never changed it. GitHub's record of a run does not name the base, and a run against another base could have tested another tree or a weaker `ci.yml`. Since ADR-0066 such a run is always a full one, so full mode alone does not rule it out.
- The newest run of `ci.yml` for that head commit succeeded, and every part succeeded in it by name. A docs-only run skipped the parts, so it proves nothing about code.
- The change touches no workflow and none of the scripts that take this decision: what CI does only on a push has not run yet.

Why the trees are equal: a pull request run tests the merge of the head with the tip of main at that moment. Main only moves forward, so that tip is contained in the old main, which the head contains. Merging a commit with something it already contains gives that commit's own tree.

**The parent need not be proven.** The parts ran on the whole tree, not on a difference, so what was red or untested before says nothing about it. A docs-only pull request is the exception, and it is never proof. The one part that a pull request may leave out is the patient app's Android build; the push then runs it, as before.

**Any doubt runs everything:** a missing field, an API error, an answer that stays late. The required check `verify (full)` accepts a proof only on a push, in full mode, from a `proof` job that succeeded.

**What a pull request can do to it.** The proof reads GitHub's record of commits, pull requests, runs and jobs, never a check, a status, an artifact or a file that a pull request can write. That record is worth what the run behind it was, so the run must start clean:
- No job of a pull request restores a cache. A pull request can save entries in its own cache scope and remove the step that did so in a later commit; a run that restored them would have tested more than its tree. The pub cache was the only one in use. `dart` and `android` now download the packages, checked against the hashes of `pubspec.lock`: 13 to 17 s instead of 2 to 7.
- Code of the tree itself can still cheat: a pull request can weaken a test or a script. Main would run that same code, so review guards that, before and after this decision. A change to `ci.yml` always runs in full.
- Whoever can push a branch here can also push a workflow with more rights. It could delete a red run and leave an older green one of the same commit; it could not write a result. That person is trusted, as before.

Only `proof` may read runs and pull requests (`actions: read`, `pull-requests: read`); it needs no `checks: read`.

**2. Nightly run.** `nightly.yml` calls `ci.yml` three times in a row at 22:37 UTC, or by hand. It is skipped when main has not changed since the last green night. All parts are repeated, not only `node`, `api`, `web-shell` and `e2e`: the browser tests of `packages/ui` had flakes too, and one workflow called three times needs no second list of jobs. At that hour the clinic's day is already the next one while the UTC date is not, which caused three red runs.

**3. One issue.** `main-health.yml` keeps one issue with the label `main-red`: opened when a push or a night fails, rewritten while it lasts, closed when both are green. It reads the state afresh each time and one run works at a time, so there is no second issue. A docs-only push does not clear a red part, a red night clears nothing of another night, and the issue stays open while a failed run is being run again. It alone holds `issues: write`, runs main's own code and takes from the run that woke it only its number and attempt. A run counts only when its commit is on main, and the names of jobs are cut to plain characters: forks and tags can be called main too.

**4. Shorter pull requests.** The API runs in five shards, dealt out by time instead of by a hash of the path (`apps/api/vitest.sequencer.ts`). The screenshots leave `ui` for `ui-shots`.

**5. Speed targets.** `year-speed` and `search-bench` still run in full in every pull request and check the answers, the plans and that no other clinic's rows appear. Their times are asserted at night and in every run by hand. Only `ci.yml` turns them off (`SHIFA_SKIP_SPEED_LIMITS`).

No test was removed.

## Consequences
+ Of the 15 merges up to #360, 11 would have been proven, 1 was docs-only and 3 changed CI itself. A full push took 20 to 31 minutes there and 15 after ADR-0066 (run 51850183899); a proven one should take about 3, or about 10 when it must build the Android app (an estimate from the times of its jobs).
+ Unstable tests show up at night, in three samples, and not in the next pull request.
− A test that fails now and then is found the next night, not half an hour after the merge. A product bug behind such a test (the reception bell, 2026-12-25) stays that long.
− A report or a search that becomes slow is found at night, after the merge.
− The proof assumes that main is never rewritten. Branch protection refuses that; after an administrator does it, start the nightly run by hand.
− The first `proven` pushes, the nightly run and the issue can only be seen working after the merge: they exist on main only.

## Alternatives considered
- Compare only the trees and look for a green `verify (full)`: a docs-only pull request has one too, and so has a run against another base.
- Accept a docs-only run when the parent was proven: a docs-only push already runs only the docs checks.
- Let the pull request store its result in an artifact or a cache: code of the pull request could write it.
- The issue from a job inside `ci.yml`: the nightly run calls that file, so it would need the right to write issues too.
- A merge queue: not available to a repository owned by a personal account.
- Skip `ui` when a pull request does not touch it: 3 of 54 would have, for one more rule to get wrong.
