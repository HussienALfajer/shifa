# A-08-16 UI code 6: «أوراق اليوم», the blank sheet and offline drafting

Status: Planned · Tier: T0 · Branch: `feat/A-08-16-ui-reception-papers-and-offline` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 26, 27, section «Offline», on screen · Requirements: CLN-19, CLN-32 · Decisions: OD-261, ADR-0031

## Goal
Reception prints today's papers, any clinic can print a blank sheet, and a doctor who loses the connection keeps the typed lines.

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — «أوراق اليوم» (list, empty, printed, loading, error, no permission); «ورقة وصفة فارغة»; prescription lines in A-07-16's encrypted visit draft store, sent and checked again on reconnect.
5. Flutter — none.
6. End-to-end — reception prints from «أوراق اليوم»; lines typed offline survive a reload and are checked on reconnect; screenshots compared with the drawings.

Tests written first: store and page tests; the two journeys; the device holds no draft after sign-out.
Estimated hand-written lines: ~3,450.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «أوراق اليوم», the blank sheet, offline lines.
- Spec criteria added or amended: 55, 56.
- Components: DocumentPreview.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Needs A-07-16 merged (its draft store and device key).
