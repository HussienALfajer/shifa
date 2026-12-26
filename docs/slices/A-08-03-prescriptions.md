# A-08-03 Prescription drafts, the allergy check, issue, cancel and replace

Status: Done (#317, 2026-12-24) · Tier: T0 · Branch: `feat/A-08-03-prescriptions` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 5–16, 21, 30, 37–42, 45, 49, 50, 35, 36 · Requirements: CLN-16, CLN-17, CLN-18, CLN-12, CLN-20 · Decisions: OD-10, OD-260, OD-262, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Prescription drafts, the instruction line and the allergy check
**Goal.** The doctor writes a prescription draft in the visit from search, favourites, a saved template or the last prescription; it saves itself, and a drug that meets a recorded allergy warns by name and group, saying plainly what was not checked.

- Contracts — `clinical-prescriptions` (prescription, line, `safety` per line: `clear`, `match`, `related`, `unchecked` with its cause; templates); 409 `stale`; `allowed` keys `edit_prescription`, `issue_prescription`, `discard_prescription`.
- Database — `prescription`, `prescription_line` (dose NUMERIC, 1–15 lines), `prescription_template` and its lines (≤ 100 per doctor). FORCE RLS, isolation cases.
- API — one tested package function composes the Arabic instruction from the fields, shared by server, screen and print; the allergy matcher (name through ADR-0034's normaliser, group, our related-groups table) runs on every save and copy; acknowledgement with a reason kept with the line; copy sources mark archived and withdrawn drugs; the same drug twice warns.
- Web — none (A-08-06).

Tests written first: the instruction function over every frequency, timing and duration with Arabic number forms; table-driven name, group and related-group matches; free text and a missing group answer `unchecked`; limits; `stale` loses no line; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة» drafts, saves, acknowledgement, templates, `safety` in search.
- Spec criteria added or amended: 6 (amended), 38–42, 45.

Notes: Interactions and dose limits are out of scope and the API must not carry a field that suggests they were checked (criterion 16).

## Part 2: Issuing: number, lock, cancel, replace and current medications
**Goal.** The doctor issues a prescription before the visit is signed; it gets a number, never changes again, and is corrected only by cancelling, with or without a replacement.

- Contracts — `clinical-documents` (issue with `commandId`, `expectVersion`, signing choice, medication ticks; cancel with reason and what to do with the added medications; replace); 409 `document_issued`, `allergy_unacknowledged`, `draft_prescription`, `visit_signed`.
- Database — `clinical_document` (kind, number, state, frozen content, template and layout versions, signing choice, `replaces`), `document_counter` per clinic, kind and year; a guard trigger refuses any change to an issued row except its cancelling. FORCE RLS, isolation cases.
- API — issue in one transaction: the allergy check again on the chart as it is now, freeze, number, lock, history items; idempotent by `commandId`; two tabs get the same document; signing a visit (A-07-07) refuses while a draft exists; merge (A-03) moves documents and keeps the printed name and file number.
- Web — none (A-08-06).

Tests written first: issue before signing; every later write refused by the API and by the database guard; parallel numbering; an allergy added after drafting stops the issue; cancel and replace after signing; medications added once and ended on cancel; a merged chart; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): issue, preview, cancel, replace, last prescription, recent drugs, the signing gate; the merge preview gains `documents`.
- Spec criteria added or amended: 39, 42, 49, 50.

Notes: The frozen content holds everything print needs, so A-08-04 renders from it alone and never reads the chart.

## Size
Estimated hand-written lines: ~8,750; built ~7,700. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Decided while building
Contract differences are in the [contract](../specs/clinical/A-08-screen-contract.md)'s rows.
- **A save replaces the lines** under the visit's lock. A reason for an allergy stays with its line while the line keeps its medicine, and answers only the allergies it was given for, as they were then: a new one, one changed since, or a `related` that became a `match` asks again. No copy (last prescription, template, replacement) carries a reason.
- **`allergy_not_recorded`** is a cause of `unchecked`: with nothing recorded and no «لا حساسية معروفة», no line may look checked.
- **While a list is hidden** the check compares names alone and says so (`namesOnly`); an unchecked line never stops the issue, a met allergy without a reason does.
- **A drug's own group never reads as clear.** An allergy that names the group is a `match`; one to another medicine of the group is at least `related`, also for the groups that no allergen of the list stands for.
- **Refusals that carry a chart's content** (409 `stale`, `allergy_unacknowledged`) and repeated commands write the same audit row a read does. The drug search with a prescription says the state only, and writes that row once in ten minutes.
- **The same medicine twice** is by generic name, in any strength, and free text of that name.
- **Issuing answers its document** to any later press, whichever `commandId` or version it names. The number is the last lock taken, so doctors wait for each other for that moment only; a failed issue leaves no gap. A clinic drug changed after the draft was read answers `stale` with the new version. 30 issues a minute for each member.
- **Frozen content** holds names of files only for the logo; the signature's and the stamp's are columns no route answers. The allergy check and its reasons are not on the paper. A diagnosis prints with its side and «مبدئي» when it is provisional.
- **Current medications.** The item of the same drug is updated, never repeated; a name typed by hand joins the drug of that name; another strength is another item. An item stays the first document's, but for one a replacement takes over; cancelling that document ends it only when no other issued document was ticked for it, and otherwise it becomes that document's. Blood thinners are marked `anticoagulant`.
- **On a signed visit** the only draft is a replacement; discarding it leaves the document cancelled. A prescription does not change the visit's version; its own signal says it changed.
- **Last prescription** needs `clinical.notes.write`, as the contract says; whoever wrote it, in a branch the member reads.
- **Templates** keep their lines as one JSON value in one table, not a table of lines: they are read and replaced whole. They are the doctor's own words, so saving one is not audited.
- `print_document` is not in `allowed`, `printed` is null and `storedCopy` is `pending` until A-08-04.

## Stopped at
Built (2026-12-24). The platform's drug and allergen lists stay hidden until reviewed (OD-10).

## Evidence
- `verify` (fast): every step and package ran; the last run failed three API tests that hold exact lists (the visit's actions, the merge's keys) and, under load, one three-second wait of `a07-offline.test.tsx`; each passes after its fix, the wait three times alone. `verify` (full): in CI, on the pull request.
- Isolation suite: passes, with a case for each of the five new tables.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-24): no path between clinics, no route without its check. Fixed, each with a test unless said:
  - Blocking: an allergy to a medicine of the drug's own group read as `clear` for the groups without an allergen of their own (enalapril with captopril).
  - Blocking: a reason survived the correction of the allergy it answered.
  - Blocking: the drug search and repeated commands read the chart's allergies without an audit row.
  - Cancelling an older prescription ended a medicine a newer one still gives; it ended medicines of an archived chart; a new dose kept another member's confirmation.
  - A clinic drug renamed between the preview and the issue was frozen unread.
  - No limit on issuing; a template named with no letters answered 500; typed allergies stayed in memory (no test); the leak test did not record query spans; the audit row of an issue did not say whether the diagnosis is printed.

## Locked test changes
All made after the reviews, with the behaviour they found wrong: `documents.test.ts` (what ends with a cancelled document), `issuing.test.ts` (the audit row's two new fields), `prescriptions.test.ts` (the search's `safety`), `prescription-leak.test.ts` (query spans). Cases were added to each; none was removed or loosened.

## Notes for the next session
- A-08-04: render from `clinical_document.content` (`Frozen` in `clinical-documents.ts`) with `template` `shifa:print/prescription` v1; the logo, signature and stamp file ids are the row's columns. Fill `prints`, `printed`, `storedCopy` and the `copy` mark in `documents.service.ts` and `documents-store.ts`, and add `print_document` to `allowed`.
- A-08-05: `clinical_document` already takes the report kinds, their own counters and a null visit; `DocumentsService.cancel` answers 404 for a document without a visit until then.
- A-08-06: show 409 `draft_prescription` when signing; a stale save's answer holds the server's whole draft.
