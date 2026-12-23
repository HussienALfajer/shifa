# A-08-07 UI code 2: reports, templates, bundles and clinic drugs

Status: Planned · Tier: T0 · Branch: `feat/A-08-07-ui-reports-and-templates` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 3, 7, 17–22, 33, 45–48, 54 on screen, 35, 36 · Requirements: CLN-21, CLN-22, CLN-17, CLN-23 · Decisions: ADR-0009, ADR-0046, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Medical reports
**Goal.** The doctor writes, previews and issues the three reports.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — report editor per type with the live preview, section picker, date warnings, draft, issued, cancelled and replaced states, entry from the visit and the chart.
- End-to-end — sick leave → issue → cancel and replace; screenshots compared with the drawings.

Tests written first: page tests per type and state; the journey.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «التقارير».
- Spec criteria added or amended: 47, 48.
- Components: DocumentPreview.

Notes: Reuses the issue dialog and viewer of A-08-06.

## Part 2: «قوالبي وباقاتي» and clinic drugs
**Goal.** The doctor manages favourites, templates and bundles and applies a bundle in the visit; the owner manages «أدوية العيادة».

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — «قوالبي وباقاتي» (list, editor, shared by others, limit reached), the apply dialog, «أدوية العيادة» (list, add, edit, archive).
- End-to-end — a bundle saved from a visit and applied to another; screenshots compared with the drawings.

Tests written first: page tests per state; the journey.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «قوالبي وباقاتي», applying a bundle, «أدوية العيادة».
- Spec criteria added or amended: 45, 46, 54.
- Components: PrescriptionLine.

Notes: The line editor is A-08-06's; reuse it in templates and bundles.

## Size
Estimated hand-written lines: ~7,100. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
None yet.
