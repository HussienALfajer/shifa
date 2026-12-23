# A-08-15 UI code 5: «هوية العيادة والطباعة», «طباعتي» and the admin lists

Status: Planned · Tier: T0 · Branch: `feat/A-08-15-ui-branding-and-admin-lists` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 2, 28–32 on screen · Requirements: PLT-05, PLT-15, PLT-37, PLT-38 · Decisions: OD-261, OD-262

## Goal
The owner sets branding and layout against a live sample, the doctor sets their print profile, and the super admin reviews and enables the three new lists.

## Plan
1. Contracts — only what the check against the built API finds.
2. Database — none.
3. API — only what the check finds.
4. Web — «هوية العيادة والطباعة» with branch overrides, sample and test print; «طباعتي» in My account; the print right in the team screen; admin «القوائم السريرية» with drugs, prescription templates and report wording.
5. Flutter — none.
6. End-to-end — the owner uploads a logo and the sample changes; a doctor uploads a signature; screenshots compared with the drawings.

Tests written first: page tests per state; the journeys; the signature never shown to the owner.
Estimated hand-written lines: ~4,050.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «هوية العيادة والطباعة», «طباعتي», admin «القوائم السريرية»; one row in the team screen's rights.
- Spec criteria added or amended: 31, 51–53, 57, 58.
- Components: DocumentPreview, ImageUploadField.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The admin lists page exists (A-07-15): three tabs and their item views are added.
