# <Phase>-<nn> <Slice title>

Status: Planned | In progress | In review | Done (#<pr>, <date>) · Tier: T0 | T1 | T2 · PR: auto-merge | waits for the owner · Branch: `<type>/<phase>-<nn>-<name>`
Spec: `docs/specs/<area>/<id>-<name>.md` · Requirements: <IDs, e.g. SCH-07, SCH-08>

<!-- Keep this file under 10 KB: CI warns about a larger new one. What outlives the slice goes
to the spec, the screen contract (`docs/specs/<area>/<id>-screen-contract.md`) or an ADR. -->

## Goal
One or two sentences: what the owner or a clinic can do after this slice.

## Plan
The work by layer, in order (contracts, database, API, web, Flutter, journeys), naming the criteria and contract rows it delivers. A design slice: screens, checkpoints, sources.

Tests written first: <each with the criterion it proves>.
Estimated hand-written lines: <n>. Parts, when above 8,000: <part 1; part 2>.

## Decisions
Decisions Claude took in this slice that can be undone: <what, why, how to reverse>. Questions for the owner go to `docs/open-decisions.md`, not here.

## Locked test changes
<test, change, reason (OD-148)>, or none.

## Stopped at
<one line, updated when a session ends early; "Done" at the end>

## Evidence
- checks (workflow §5): typecheck and lint of <packages> · tests by path: <n passed> · CI run: <link>
- Reviewed at `<sha>`, fixes reviewed at `<sha>` (second look: T0 only) · findings fixed: <list>; left: `docs/backlog/from-<slice-id>.md`
- Screens compared with <drawing>: <differences explained>
- Not checked: <list>
