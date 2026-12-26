# ADR-0067: Slices of 5,000 to 8,000 lines, review gates as they really are, drawings approved on one card

Status: Accepted (owner, 2026-12-25) · Date: 2026-12-25 · Deciders: product owner (with Claude)
Supersedes: [ADR-0032](0032-slice-size-budget-4000-lines.md); the risk-tier and per-slice review text of [ADR-0025](0025-development-methodology-claude-code.md); "every PR gets auto-merge" in [ADR-0028](0028-allow-all-permissions-and-auto-merge.md), for the changes listed below; "review one screen at a time" in [ADR-0053](0053-design-slice-researched-and-drawn-in-full.md). Closes OD-241.

## Context
An audit of the way of working on 2026-12-25 compared the written rules with what happens:
- 46 of the 51 feature commits since 2026-12-15 are above the 4,000 lines of ADR-0032 (median 7,191), by the owner's choice (OD-264, OD-269, OD-279, OD-281), so the size warning said nothing.
- The workflow promised that the owner reads every T0 line and merges it himself. No merged pull request has a human review, and 63 % of the slices were T0, screens included.
- Reviewers find real blocking bugs, but the fixes often merged without a second look (A-11b-04 says so itself).
- In five drawing reviews the owner answered "keep, next" about 45 times (OD-241); A-09-01 and A-12-01 were approved on one card without a loss.
- "Ask, do not guess" stood beside about 40 decisions Claude took under delegation.

## Decision
**Slice size.** A slice is one feature part the owner can accept, usually 5,000 to 8,000 hand-written lines. Above 8,000 its plan names parts, and each reviewer runs once per part. The pull-request warning is at 8,000 and still never fails.

**Gates.**

| Tier | What it covers | Gate |
|---|---|---|
| T0 | Authentication and sessions; RLS and tenant context; the database guards of clinical and money records; permission keys; public unauthenticated routes; patient data stored on a device; destructive migrations; branch protection and workflow permissions; a gate or a protection made weaker | `reviewer` + `security-reviewer`, full CI, auto-merge |
| T1 | Everything else with behaviour; CI and `verify` steps, hooks, review agents and the rules they enforce; `CLAUDE.md`, `REVIEW.md`, workflow §2 and the Project instructions; a screen on an existing API is at most T1, unless it stores patient data on the device or opens a public route | `reviewer`, full CI, auto-merge |
| T2 | Copy, other docs, styling, other internal tooling, added tests | CI only, auto-merge |

**What waits for the owner's click.** A pull request with one of these is opened without auto-merge, with a five-line risk summary in Arabic: a migration that deletes or rewrites data; a change to the permission model; a change to branch protection or workflow permissions; an exception to the protected files, or a change that weakens that check or shortens this list. Before the first real patient or the first production credential, changes to sign-in, money and clinic isolation join the list.

**Second look.** When a blocking, high or medium finding is fixed in a T0 slice, the same reviewer looks at the fix commits only, two rounds at most. The slice file records "Reviewed at `<sha>`, fixes reviewed at `<sha>`". If the second look finds nothing in 15 slices, it is dropped.

**Drawings.** All boards of a checkpoint are drawn and pass the `critic`; then the owner gets one card: the links, and the gaps and improvements numbered with their cost, everything kept unless named. At most three checkpoints per spec. The dental chart and the orthopedic chart are each reviewed on their own. The rest of ADR-0053 stands: research first, everything recommended drawn at once.

**Who decides.** The owner decides scope, business and clinical rules, money, law, privacy exposure, real users, production and anything hard to undo; these are asked together, once per spec, the recommendation first. Claude decides everything else that can be undone, records it under "Decisions" in the slice file and lists it in the report. Only questions for the owner go to `docs/open-decisions.md`.

**Unattended runs** (`/run-phase`, in Project threads). Kept from the old workflow: an approved spec, output only as a pull request, green CI, and a stop limit (three failed attempts at the same problem, or the plan's usage limit near). Dropped, because a thread has neither: the Stop-hook check (hooks do not run there; CI repeats the protected-files rule) and sandboxed permissions (cloud sessions run without the sandbox, OD-83). A turn or money budget per run is replaced by the stop limit.

## Consequences
+ The rules describe what happens, so a sentence about safety can be trusted.
+ Security reviews go where the risk is, T0 fixes get a second look, and the owner answers one card instead of ten to fourteen.
− Large pull requests are the rule; the review per part is the counterweight.
− T0 changes still merge without a human reading them. The list above grows before real patients, and it is the only stop.
− A weak screen can slip through in a batch, and Claude can take a business rule for a reversible choice; the report lists each decision so that the owner can reverse it.

## Alternatives considered
- Back to 4,000 lines: more pull requests through a CI that merges one at a time.
- The owner's click on every T0 pull request: nobody can read 20,000 lines, so the click would mean nothing.
