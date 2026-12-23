# A-08-12 UI code 2: issuing, printing and the document viewer

Status: Planned · Tier: T0 · Branch: `feat/A-08-12-ui-issue-print-and-viewer` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 9–12, 21–25, 30, 34 on screen · Requirements: CLN-03, CLN-12, CLN-19, CLN-20 · Decisions: OD-260, OD-262

## Goal
The doctor issues and prints from one dialog, and anyone allowed opens, reprints, cancels or replaces a document from the chart.

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — issue dialog with preview, signing choice and medications; browser print through `web-shell/src/print`; document viewer; cancel and replace; timeline rows and the medication link; the question when signing a visit with a draft.
5. Flutter — none.
6. End-to-end — prescription → issue → print; cancel and replace after signing; screenshots compared with the drawings.

Tests written first: page tests per state; the journeys; the print page test in the form of A-06's.
Estimated hand-written lines: ~4,050.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «إصدار الوصفة», «المستندات»; the visit's sign answers 409 `draft_prescription`.
- Spec criteria added or amended: 42 (copy lines), 43, 49, 50.
- Components: DocumentPreview.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Browser print uses `@shifa/print-templates`; no second copy of a template in the client.
