---
name: spec
description: Interview the owner once and write the spec of a new feature, before any plan, drawing or code. Use when a feature or a phase part has no approved spec in docs/specs/. Not for a bug, a small change, or a feature whose spec exists (/slice-plan).
argument-hint: "<area> <feature name>"
---

Write the spec for: $ARGUMENTS

1. Read the area's domain doc (`docs/domain/`), `docs/product/scope-release-1.md`, `docs/product/design-principles.md`, the ADRs they cite and `docs/open-decisions.md` (open questions only; find a cited `OD-NN` with `git grep -n "| OD-NN " docs/`). Collect the requirement IDs (`SCH-07`).
2. Ask the owner in Arabic, with `AskUserQuestion`, everything that is his to decide (`CLAUDE.md`, "Talking to the owner") and that the docs do not answer: all in one round, 3 to 4 options each, your recommendation first. Decide the rest yourself and list it in the spec. An answer that settles an open decision is recorded there.
3. Write `docs/specs/<area>/<id>-<name>.md` in English:
   - goal and requirement IDs; user stories (role → action → outcome) with the Arabic terms of the interface;
   - acceptance criteria, numbered, each testable; edge cases, offline behaviour, permissions per role;
   - money, abuse and privacy: tenant scope, audit, what is never logged;
   - verification contract: for every criterion, the test or check that proves it;
   - what is out of scope, decisions taken by Claude, and open questions (none left at approval).
4. With UI, add a screen inventory in words, grouped by app: each screen's purpose, sizes and every state with its data and actions. No drawing here: `/design-slice` draws them before the API. The verification contract then includes: drawings and screen contract approved, each contract row proven by a contract test, the built screen compared with its drawing.
5. The owner approves the spec; inside `/run-phase` and without UI, the same card shows the slice list (`/slice-plan`). A decision that shapes the architecture becomes a new ADR.

Keep it under about 8 KB; split by sub-feature if it grows.
