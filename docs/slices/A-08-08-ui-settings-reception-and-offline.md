# A-08-08 UI code 3: branding, «طباعتي», admin lists, reception and offline

Status: Done (#322, 2026-12-24) · Tier: T0 · Branch: `feat/A-08-08-ui-settings-reception-and-offline` (built in a project thread, on its own branch)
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
Estimated hand-written lines: ~8,100; built ~10,100 with its tests. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Built (2026-12-24). No contract, API or schema change was needed.

## Decisions
All by Claude (delegated), none against the spec or the drawings.
- The sample on the settings pages is the very page of `@shifa/print-templates` that is printed. On paper printed beforehand the spaces left empty are outlined and named on the screen only (`withSpacesNamed`).
- «أوراق اليوم» reads the branch's list once and narrows it on the page: words typed are never sent. A paper sent to the printer is asked about («هل خرجت؟»), also when the printer's window did not open, since the server has written the print down.
- The blank sheets of all the branch's doctors are read ahead, so any of them prints without a connection.
- A prescription's draft is kept on the device as a visit's note is (`device/open-page.ts`), as one more kind of row that waits; no new database version. Leaving the page with lines on the device asks nothing: the tray shows them.
- Words on the device that meet words already typed on the page are joined three ways over what both started from (`prescription/rejoin.ts`); a line both changed stays twice, marked. Over a draft changed elsewhere the doctor chooses a version, as before.
- A paper asked for before a sign-out is not printed after it (`same-member.ts`), here and in A-08-06's viewer.

## Evidence
- Web: A-08's page and store tests with A-07's device tests, 270 of 270; `print-templates` templates 22 of 22; ImageUploadField 26 gate tests and 6 stories, its screenshots added.
- Isolation suite: unchanged (no API or schema change); the whole suite runs in CI's `verify (full)`.
- End-to-end: `clinic-web-a08-printing.spec.ts`, 5 of 5 (logo to sample, signature, reception's print and a paper taken back, lines offline across a lost page, a sign-out that leaves none); axe clean in light and dark at 390, 768 and 1280. `admin-console`, `a07-offline` and `a08-prescription` pass.
- Screenshots compared with `A08Branding`, `A08MyPrint`, `A08Today` and `A08TodayPhone`.
- Reviews (`reviewer`, `security-reviewer`, `critic`). Fixed, with tests:
  - Blocking: a dose changed offline was replaced by the old one when something was typed before the device answered, and a deleted line came back.
  - A late answer opened a patient's paper after sign-out; names stayed after the print right was taken away; a write on its way could outlive a cleared device; a signature's upload could start over in another clinic.
  - Lines of a draft issued elsewhere could not be read; «طُبعت» beside a print that failed; a save blocked without a reason; doctors that did not come read as none; a saved logo that could not be read looked like no logo; the sample scrolled out of sight; the blank sheet's fields cut off on a phone and its button below the fold; 44 px buttons under a finger.
  - Found by the journey: a preview could say «تعذّر عرض الورقة» while its frame had a document without a root yet (A-08-06).
- Deferred to backlog: the time of a print in «أوراق اليوم», the order of the sign-out question's buttons, a title inside a name.

### Locked test changes
No assertion was removed or loosened. `a07-device.test.ts`: `closeNote` is now `leave`; `a07-lists.test.tsx`: a hidden list's answer has `alsoHidden`.

## Notes for the next session
- A-08-07 finds the picture of a paper in `clinical/documents/paper.tsx` (`HtmlPreview`) and the guard of a late print in `clinical/same-member.ts`.
