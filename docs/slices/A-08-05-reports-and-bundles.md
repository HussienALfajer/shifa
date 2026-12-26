# A-08-05 Medical reports and plan bundles

Status: Done (#320, 2026-12-24) · Tier: T0 · Branch: `feat/A-08-05-reports-and-bundles` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 17–22, 33, 45–48, 50, 35, 36 · Requirements: CLN-21, CLN-22, PLT-15, PLT-32, CLN-23 · Decisions: ADR-0009, OD-144, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Sick leave, medical report and referral letter
**Goal.** A doctor starts a report from a visit or the chart, finds it filled from the record, edits it, issues it and corrects it only by a replacement.

- Contracts — `clinical-reports` (draft per type, prefill, issue, cancel, replace through A-08-03's shapes).
- Database — `report_draft` (type, template `url|version`, answers, version); issued reports are `clinical_document` rows. FORCE RLS, isolation case.
- API — three definitions in the template engine (A-07 criterion 5); prefill from the visit sections the doctor picks, diagnoses, medications and allergies; inclusive end day; a start before the issue day warns; the diagnosis on a sick leave off by default; custom fields marked for print, never sensitive ones or those the doctor may not view; A4 templates with goldens.
- Web — none (A-08-07).

Tests written first: each type's prefill; the end day over month and year ends; numbering per type; replaced number printed; custom fields sensitive, hidden and allowed; goldens of the three reports on one and two pages; isolation case.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): every row of «التقارير».
- Spec criteria added or amended: 47, 48, 50.

Notes: Report wording suggestions are the clinical list of A-08-02 and stay hidden until reviewed.

## Part 2: «باقات الخطة»
**Goal.** A doctor saves diagnoses, prescription lines, advice and follow-up as one bundle, shares it with the clinic's doctors if they wish, and applies it to a draft visit with a tick per part.

- Contracts — `clinical-bundles` (bundle, list own and shared, copy, apply with parts, result per part).
- Database — `plan_bundle` and its parts (≤ 100 per doctor, `shared`). FORCE RLS, isolation cases.
- API — create from the current visit or from scratch; only the owner edits; apply in one transaction: append text, skip diagnoses already there, make prescription lines a draft with the allergy check, prefill the follow-up; a departed doctor's shared bundles stay usable and are marked.
- Web — none (A-08-07).

Tests written first: ownership and sharing; partial apply; append without overwriting; the section limit; rollback on any failure; a signed or another doctor's visit refused; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): bundles, preview, apply, undo.
- Spec criteria added or amended: 45, 46.

Notes: Uses the note, diagnosis and follow-up writes of A-07; it adds no second way to write a visit.

## Size
Estimated hand-written lines: ~7,250; built ~7,200. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Decided while building
Contract differences are in the [contract](../specs/clinical/A-08-screen-contract.md)'s rows. The person delegated the decisions (2026-12-23); each can be changed later without a migration unless said.
- **Database** (expand only): `20261224020446_a08_reports_and_bundles` (`report_draft`, `plan_bundle`, `plan_bundle_application`, the new command kinds) and `20261224020448_a08_report_and_bundle_policies`. Rollback: the previous API ignores the new tables; nothing to undo. A bundle's parts are JSON in its row, read and written whole; what one bundle added to a visit is its own row, so it can be undone after the bundle was changed or deleted.
- **What a report starts with.** A leave starts today and has no diagnosis until the doctor takes it. A medical report is «من يهمّه الأمر». A referral has the current medications and the allergies, or «لا حساسية معروفة.» and «لم تُسجَّل.»; a text too long for its field is left to the doctor.
- **One open draft** per doctor, kind, patient, branch and visit: starting again goes on with it. Another doctor's draft is 404, not 403. A report from the chart alone is of the active branch (403 without one). A doctor whose «عرض الملاحظات» is switched off reaches no draft of theirs.
- **A letter that leaves an allergy out** warns by its allergies field alone: a name that is only in the reason does not count. Neither warning stops the issue.
- **Custom fields** on the paper are read again at issue with the roles of the doctor who issues, and frozen; a sensitive one is never printed, even when marked.
- **Cancelling a report** holds the chart, not the visit, because it may have none. On an archived chart it can be cancelled, without a replacement.
- **Paper.** The three templates are frozen by hash in `frozen-reports.json`. Text longer than a page goes on to the next at the end of a sentence, with «يتبع».
- **Applying a bundle** adds only: advice after the plan on a line of its own; advice the plan says, a diagnosis the visit has, and a line of a drug the draft has at any dose, are not added again and show `already` (another strength is another drug). Two lines of one drug within the bundle, a dose taken down in steps, both go in. The lines join the visit's last draft prescription. The follow-up is proposed with its date and nothing is booked; the last bundle with one counts.
- **Undoing one** is whole or not at all: 409 when a diagnosis, a line or the advice it added was changed or issued. The words are found on their own lines wherever they stand, once. A prescription begun by a bundle goes with its last line, unless advice was written on it. The plan's «منسوخ من» mark, if applying ended it, does not come back.
- **Bundles name no patient**, so they are not audited, as templates are not; making one from a visit is a read of it, and is.

## Stopped at
Built (2026-12-24). No screen shows the new routes yet: A-08-07.

## Evidence
- `verify` (fast, affected): all steps and packages pass. Two older isolation cases timed out under the machine's load and pass alone (236 of 236); the list of chart foreign keys gained `report_draft`. The full run is CI's.
- Isolation suite: passes with the three new tables; a doctor of another clinic gets 404 on every report and bundle route.
- Paper: goldens of the three reports on one and two A4 pages. No screens in this slice.
- Tests were written beside the code, not locked before it; no locked test was changed.
- Reviewer findings fixed: a draft was reachable without «عرض الملاحظات»; a bundle's taper lost its second step; the open draft ignored the branch; half a surrogate pair answered 500; the read's audit row did not name the visit; the bundle list had no limit; the same advice was added twice; the other-clinic tests used an owner. Deferred to the [backlog](../backlog/README.md): two.

## Notes for the next session
- A-08-07, reports: draw the live preview with `documentHtml` on `page` with `report.answers` changed as the doctor types; the fields, their order, lengths and which are required come from `@shifa/clinical-templates/report`, the same definitions the API checks. `missing[]` says what is still needed; a choice (one section at least) lists all of its fields.
- A-08-07, issuing a referral: read the draft again before the dialog; an allergy recorded since it was opened is only a warning on that read, and the server does not refuse the issue (backlog).
- A-08-07, conflicts: `stale` on a report carries `reportDraft`; keep what was typed beside it.
- A-08-07, bundles: tick by the preview's part ids and send its `bundleVersion` and `visitVersion` back; leave a line that is `already` or `match` unticked. After applying or undoing, the answer (`VisitPlan`) replaces the plan section, the diagnoses and the draft; `followUp` prefills the booking dialog.
- The visit's `bundles[]` keeps «تراجع» available after a reload.
- The viewer, cancel, print, timeline and «أوراق اليوم» take the three kinds through the routes of A-08-03 and A-08-04 unchanged.
