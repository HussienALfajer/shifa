# A-08-14 UI code 4: «قوالبي وباقاتي» and clinic drugs

Status: Planned · Tier: T1 · Branch: `feat/A-08-14-ui-templates-and-bundles` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 3, 7, 17, 18 on screen · Requirements: CLN-17, CLN-23 · Decisions: ADR-0046

## Goal
The doctor manages favourites, templates and bundles and applies a bundle in the visit; the owner manages «أدوية العيادة».

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — «قوالبي وباقاتي» (list, editor, shared by others, limit reached), the apply dialog, «أدوية العيادة» (list, add, edit, archive).
5. Flutter — none.
6. End-to-end — a bundle saved from a visit and applied to another; screenshots compared with the drawings.

Tests written first: page tests per state; the journey.
Estimated hand-written lines: ~3,700.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «قوالبي وباقاتي», applying a bundle, «أدوية العيادة».
- Spec criteria added or amended: 45, 46, 54.
- Components: PrescriptionLine.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The line editor is A-08-11's; reuse it in templates and bundles.
