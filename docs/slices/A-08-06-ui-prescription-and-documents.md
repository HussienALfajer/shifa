# A-08-06 UI code 1: components, the prescription, issue, print and viewer

Status: Planned · Tier: T0 · Branch: `feat/A-08-06-ui-prescription-and-documents` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 4–16, 21–25, 30, 34, 38–43, 49, 50 on screen, 35, 36 · Requirements: CLN-16, PLT-38, CLN-17, CLN-18, CLN-03, CLN-12, CLN-19, CLN-20 · Decisions: ADR-0040, ADR-0046, ADR-0048, ADR-0047, OD-260, OD-262, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Components approved at A-08-01
**Goal.** The components drawn and approved in the design slice exist in `@shifa/ui`, tested and synced to the Shifa Design System, before the UI code uses them.

- Web — each with `/ui-component` from its approved sheet (RTL, axe, stories, screenshots); PrescriptionLine and DocumentPreview; ImageUploadField is built in A-08-08, where it is first used.

Tests written first: the component tests, stories and screenshots of `/ui-component`.

From A-08-01:
- Components: PrescriptionLine, DocumentPreview (also the layout sample), from `A08SheetComponents`; AlertChip and UploadRow exist (A-07-10).

Notes: The design-system sync closes this part.

## Part 2: The prescription in the visit
**Goal.** The doctor writes a prescription in the visit on desktop, tablet and phone, with the alerts in view.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — the prescription screen: drug search, line editor with the composed instruction, sources, advice, autosave and conflict, warning and acknowledgement, «لم تُفحص تلقائياً», list hidden, read-only states.
- End-to-end — a prescription with an allergy warning; screenshots compared with the drawings.

Tests written first: page tests per state of the drawings; the journey; keyboard and axe.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة».
- Spec criteria added or amended: 38–42.
- Components: PrescriptionLine.

Notes: Starts with the contract check. Needs part 1 synced.

## Part 3: Issuing, printing and the document viewer
**Goal.** The doctor issues and prints from one dialog, and anyone allowed opens, reprints, cancels or replaces a document from the chart.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — issue dialog with preview, signing choice and medications; browser print through `web-shell/src/print`; document viewer; cancel and replace; timeline rows and the medication link; the question when signing a visit with a draft.
- End-to-end — prescription → issue → print; cancel and replace after signing; screenshots compared with the drawings.

Tests written first: page tests per state; the journeys; the print page test in the form of A-06's.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «إصدار الوصفة», «المستندات»; the visit's sign answers 409 `draft_prescription`.
- Spec criteria added or amended: 42 (copy lines), 43, 49, 50.
- Components: DocumentPreview.

Notes: Browser print uses `@shifa/print-templates`; no second copy of a template in the client.

## Size
Estimated hand-written lines: ~10,250. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
None yet.
