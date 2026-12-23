# A-08-04 Prescription drafts, the instruction line and the allergy check

Status: Planned · Tier: T0 · Branch: `feat/A-08-04-prescription-drafts-and-safety` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 5–8, 13–16, 36 · Requirements: CLN-16, CLN-17, CLN-18 · Decisions: OD-10, OD-260

## Goal
The doctor writes a prescription draft in the visit from search, favourites, a saved template or the last prescription; it saves itself, and a drug that meets a recorded allergy warns by name and group, saying plainly what was not checked.

## Plan
1. Contracts — `clinical-prescriptions` (prescription, line, `safety` per line: `clear`, `match`, `related`, `unchecked` with its cause; templates); 409 `stale`; `allowed` keys `edit_prescription`, `issue_prescription`, `discard_prescription`.
2. Database — `prescription`, `prescription_line` (dose NUMERIC, 1–15 lines), `prescription_template` and its lines (≤ 100 per doctor). FORCE RLS, isolation cases.
3. API — one tested package function composes the Arabic instruction from the fields, shared by server, screen and print; the allergy matcher (name through ADR-0034's normaliser, group, our related-groups table) runs on every save and copy; acknowledgement with a reason kept with the line; copy sources mark archived and withdrawn drugs; the same drug twice warns.
4. Web — none (A-08-11).
5. Flutter — none.
6. End-to-end — none.

Tests written first: the instruction function over every frequency, timing and duration with Arabic number forms; table-driven name, group and related-group matches; free text and a missing group answer `unchecked`; limits; `stale` loses no line; isolation cases.
Estimated hand-written lines: ~4,400.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة» drafts, saves, acknowledgement, templates, `safety` in search.
- Spec criteria added or amended: 6 (amended), 38–42, 45.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Interactions and dose limits are out of scope and the API must not carry a field that suggests they were checked (criterion 16).
