# A-08-07 UI code 2: reports, templates, bundles and clinic drugs

Status: Done (#323, 2026-12-24) · Tier: T0 · Branch: `feat/A-08-07-ui-reports-and-templates` (a project thread uses its own)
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
Built (2026-12-24).

## Decisions
All by Claude (delegated), none against the spec.

The referral and the chart's allergies (from A-08-05's backlog):
- A referral's issue names the allergies its doctor read (`seen`: the state, and each item with its `revision`). When the chart says otherwise it answers 409 `stale` with the draft of the same version; the letter shows the new allergy and goes out once it was read, taken in or left out on purpose.
- The issue holds the chart's history (`lockHistory`), as a prescription's does: an allergy being recorded at that moment is either seen by it or waits for it.
- A report issued from another version than the one asked for answers 409 `document_issued`, as a prescription does; the page then offers the document and never shows its own words under that number.

Reports:
- One saver per open report (`report-saver.ts`). A save that landed without its answer is recognised as one's own, so it never asks which version to keep.
- Below 1024 px the paper is folded into the card just over the issue buttons, behind «اعرض الورقة»; beside the form it left neither enough room on a tablet.
- While one types, the last paper stays until the next is laid out behind it.
- After a lost answer the signing cannot be changed: only the same request goes again.
- When the right to read ends (403, 404 on a save) the chart leaves the screen; one's own unsaved words stay to be copied. On an archived chart the form is closed and the draft may still be deleted.
- The drawn state `pdfLater` is only in the viewer, as with a prescription.

Templates, bundles and clinic drugs, where they differ from the drawings:
- Lists are ordered by «الأكثر استعمالًا» or «حسب الاسم», not by hand: the API keeps no order of one's own. Favourites come from `GET /clinical/drugs/start`, without a count of use.
- A shared bundle is copied through the editor, so that it is read and named first.
- «احفظ خطة هذه الزيارة» asks for a name and whether it is shared; what is taken is changed afterwards in «قوالبي وباقاتي». It says that the plan section's text is not taken, and sharing warns about free text. A signed visit does not offer it.
- A drug related to a recorded allergy is ticked, with its warning; one that meets it is not, until it is ticked itself.
- An answer that is lost says that trying again adds nothing twice.
- «احفظ» in the editor is not greyed out: pressed too early it says what is missing.
- A prescription's page shows only the bundles added from it; the visit shows all of them.
- A bundle's follow-up fills the visit's follow-up card and books nothing.
- «العيار» everywhere, never «التركيز».

## Evidence
- `verify`: see the pull request.
- Isolation suite: no new table or route; the report routes' cases of A-08-05 still pass, with a concurrency case for the allergy lock.
- Screenshots / recordings: `clinic-web-a08-reports.spec.ts` (4 journeys, clinic 26) and `clinic-web-a08-bundles.spec.ts` (5 journeys, clinic 25); axe clean in light and dark at 390, 768 and 1280 px.
- Reviewer findings fixed: the race between an allergy and a referral's issue (security, blocking); the false «changed elsewhere» after a lost answer; stale alerts in the bundle dialog on a prescription; a part of the visit found inside other words; words shown under another version's number; an archived draft's form; the chart left on screen after 403; from the critic, the tablet layout, the paper before its fonts, the phone's action row and the weight of the allergy notice. Deferred: [backlog](../backlog/README.md), «From A-08-07».

## Notes for the next session
- `Notices`, `PaperPreview`'s `live` and `Whole` are shared pieces: use them before writing another.
- A page that waits for the paper in a test looks for `[data-testid="paper"][data-ready="true"]`.
