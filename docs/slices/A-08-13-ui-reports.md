# A-08-13 UI code 3: medical reports

Status: Planned · Tier: T0 · Branch: `feat/A-08-13-ui-reports` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 19–22, 33 on screen · Requirements: CLN-21, CLN-22 · Decisions: ADR-0009

## Goal
The doctor writes, previews and issues the three reports.

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — report editor per type with the live preview, section picker, date warnings, draft, issued, cancelled and replaced states, entry from the visit and the chart.
5. Flutter — none.
6. End-to-end — sick leave → issue → cancel and replace; screenshots compared with the drawings.

Tests written first: page tests per type and state; the journey.
Estimated hand-written lines: ~3,400.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «التقارير».
- Spec criteria added or amended: 47, 48.
- Components: DocumentPreview.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Reuses the issue dialog and viewer of A-08-12.
