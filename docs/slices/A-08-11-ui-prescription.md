# A-08-11 UI code 1: the prescription in the visit

Status: Planned · Tier: T0 · Branch: `feat/A-08-11-ui-prescription` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 4–8, 13–16 on screen · Requirements: CLN-16, CLN-17, CLN-18 · Decisions: ADR-0046, ADR-0047

## Goal
The doctor writes a prescription in the visit on desktop, tablet and phone, with the alerts in view.

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — the prescription screen: drug search, line editor with the composed instruction, sources, advice, autosave and conflict, warning and acknowledgement, «لم تُفحص تلقائياً», list hidden, read-only states.
5. Flutter — none.
6. End-to-end — a prescription with an allergy warning; screenshots compared with the drawings.

Tests written first: page tests per state of the drawings; the journey; keyboard and axe.
Estimated hand-written lines: ~4,500.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة».
- Spec criteria added or amended: 38–42.
- Components: PrescriptionLine.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Starts with the contract check. Needs the components slice A-08-10 merged and synced.
