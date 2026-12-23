# A-08-10 Components approved at A-08-01

Status: Planned · Tier: T1 · Branch: `feat/A-08-10-components` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), section «Screens», components expected · Requirements: CLN-16, PLT-38 · Decisions: ADR-0040, ADR-0046, ADR-0048

## Goal
The components drawn and approved in the design slice exist in `@shifa/ui`, tested and synced to the Shifa Design System, before the UI code uses them.

## Plan
1. Contracts — none.
2. Database — none.
3. API — none.
4. Web — each with `/ui-component` from its approved sheet (RTL, axe, stories, screenshots); expected: prescription line, document preview, image upload field, layout sample; the final list comes from A-08-01.
5. Flutter — none.
6. End-to-end — none.

Tests written first: the component tests, stories and screenshots of `/ui-component`.
Estimated hand-written lines: ~2,300.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): none.
- Spec criteria added or amended: none.
- Components: PrescriptionLine, DocumentPreview (also the layout sample), ImageUploadField, from `A08SheetComponents`; AlertChip and UploadRow exist (A-07-10).

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Runs beside the API slices once A-08-01 is merged. The design-system sync is the last step.
