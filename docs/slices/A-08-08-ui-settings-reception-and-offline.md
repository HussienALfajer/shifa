# A-08-08 UI code 3: branding, «طباعتي», admin lists, reception and offline

Status: Planned · Tier: T0 · Branch: `feat/A-08-08-ui-settings-reception-and-offline` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 2, 26–32, 51–53, 55–58 on screen, «Offline», 35, 36 · Requirements: PLT-05, PLT-15, PLT-37, PLT-38, CLN-19, CLN-32 · Decisions: OD-261, OD-262, ADR-0031, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: «هوية العيادة والطباعة», «طباعتي» and the admin lists
**Goal.** The owner sets branding and layout against a live sample, the doctor sets their print profile, and the super admin reviews and enables the three new lists.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — «هوية العيادة والطباعة» with branch overrides, sample and test print; «طباعتي» in My account; the print right in the team screen; admin «القوائم السريرية» with drugs, prescription templates and report wording.
- End-to-end — the owner uploads a logo and the sample changes; a doctor uploads a signature; screenshots compared with the drawings.

Tests written first: page tests per state; the journeys; the signature never shown to the owner.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «هوية العيادة والطباعة», «طباعتي», admin «القوائم السريرية»; one row in the team screen's rights.
- Spec criteria added or amended: 31, 51–53, 57, 58.
- Components: DocumentPreview; ImageUploadField is built first here with `/ui-component` from `A08SheetComponents`, then synced.

Notes: The admin lists page exists (A-07-15): three tabs and their item views are added.

## Part 2: «أوراق اليوم», the blank sheet and offline drafting
**Goal.** Reception prints today's papers, any clinic can print a blank sheet, and a doctor who loses the connection keeps the typed lines.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — «أوراق اليوم» (list, empty, printed, loading, error, no permission); «ورقة وصفة فارغة»; prescription lines in A-07-16's encrypted visit draft store, sent and checked again on reconnect.
- End-to-end — reception prints from «أوراق اليوم»; lines typed offline survive a reload and are checked on reconnect; screenshots compared with the drawings.

Tests written first: store and page tests; the two journeys; the device holds no draft after sign-out.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «أوراق اليوم», the blank sheet, offline lines.
- Spec criteria added or amended: 55, 56.
- Components: DocumentPreview.

Notes: Needs A-07-16 merged (its draft store and device key).

## Size
Estimated hand-written lines: ~8,100. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
From A-08-06:
- `signImageNone` of the issue dialog links to «طباعتي» once it exists (criterion 30).
- `issuedOnlyText` may say again that reception prints from «أوراق اليوم»; `paperSystem` and `paperPreprinted` already name «هوية العيادة والطباعة».
