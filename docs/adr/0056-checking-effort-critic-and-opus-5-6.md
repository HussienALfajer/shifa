# ADR-0056: Checking effort matches the change, visible work gets a fresh critic, and sessions run on Opus 5.6

Status: Accepted (by Claude under the owner's delegation, 2026-12-22, OD-240; accepted (delegated, OD-303, 2026-12-25)) · Amended by ADR-0071 · Date: 2026-12-22 · Deciders: product owner (with Claude) · Amends: [ADR-0055](0055-slice-built-straight-through-checks-at-the-end.md) (extends "checks once at the end" to work outside `/build-slice`) and the model named in [ADR-0025](0025-development-methodology-claude-code.md)

## Context
On 2026-12-22 the owner asked that Anthropic's guidance for Opus 5.6 and for Claude Code be applied to how Shifa is built, with reversible decisions taken without asking. Three points of that guidance were not yet covered here:
- **Opus 5.6 checks more by default than Opus 5.5.** The guidance says to state how much checking is wanted, or small changes spend their time on re-run tests, benchmarks and old-against-new comparisons. ADR-0055 settled this inside `/build-slice` only. Outside it, the Stop hook ran `verify` (fast) at the end of every turn that left uncommitted code, so a round of small changes sent by the owner while trying the app paid for one `verify` per change. The owner's sessions show the cost: a question about why checks after one screen edit took about an hour, and repeated requests in other projects to hold the checks until a round of changes is finished.
- **Output people look at was reviewed by its author only.** The `reviewer` agent checks correctness against the spec and skips style on purpose. A drawing or a built screen reached the owner without a second pair of eyes, and the owner was the first to see crowded areas, cut-off text and weak states. The guidance recommends a fresh subagent that critiques the rendered result as a picky expert, with a cap on rounds.
- **The repository pinned `claude-opus-5-5`.**

## Decision
- **Checking effort outside a slice.** The changed code's tests by path once, then `pnpm verify` once before the PR. No re-run of a check that passed, no benchmark and no old-against-new comparison unless the owner asks. T0 changes and bugs that are hard to reproduce are checked as much as they need. Other work noticed on the way is listed in the report under "Found" and left alone.
- **Tweak rounds.** `/tweaks` covers a round of small changes the owner sends while trying the app: it creates `.claude/state/building` (the marker of ADR-0055, so the Stop hook is unchanged), applies each change with no checks, and runs the tests by path, `verify`, the critic and the PR once when the owner is done. A change that is a slice (an endpoint or a contract row, a migration, a permission, money, anything T0, a new component, a round past about 200 changed lines) is not a tweak. A round on a slice's open PR turns that PR's auto-merge off until the round is checked, and unchecked work in progress is committed but not pushed, so nothing unchecked can merge on green CI.
- **A `critic` agent** (`.claude/agents/critic.md`: fresh context, reads the rendered result, cannot edit) reviews a new or redrawn drawing, a UI slice's screenshots or a component sheet before the owner first sees it, from image files the session exports (it cannot open the design project); a tweak round gets one pass at its end, not one per change. It reports at most ten findings, worst first; the session checks each, fixes the real ones and says why it dropped the others. Two rounds at most. It does not replace the `reviewer` (correctness) or the owner's approval.
- **Model.** `.claude/settings.json` names `claude-opus-5-6` at `medium`. Effort levels do not carry over between models: `low` is tried on T2 work the owner reads in full, and the tiers' `high`/`xhigh` stay until a slice shows they can drop.

## Consequences
+ A round of ten small changes costs one `verify` instead of ten.
+ The owner's review of a drawing starts after the obvious problems are gone, so fewer review rounds.
+ The rule for checking is written once (`CLAUDE.md`, "Checking effort") instead of being repeated in prompts.
− During a tweak round nothing is checked, so a change can break something that only the final `verify` shows; the round is limited to small changes for that reason.
− The critic adds one agent run per screen set, and it can report matters of taste; the round cap and "check before acting" bound the cost.
− If a session dies during a tweak round, `.claude/state/building` stays and the Stop hook is quiet until it is deleted (the same weakness as ADR-0055); the SessionEnd hook now warns when the marker is left behind.
− Opus 5.6 has not run this repository's slices yet. Reverting is one line in `.claude/settings.json`.

## Alternatives considered
- A second state file for tweak rounds and a change to the Stop hook: more code for the same effect as reusing `building`.
- Asking the `reviewer` to judge the look as well: it has no rendered result and its instructions say to skip style; mixing the two weakens both.
- Keeping Opus 5.5 until a set of golden tasks is re-run: safer, but the guidance being applied is written for 5.6 and the change is one line to undo.
