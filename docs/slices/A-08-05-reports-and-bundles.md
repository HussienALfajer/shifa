# A-08-05 Medical reports and plan bundles

Status: Planned · Tier: T0 · Branch: `feat/A-08-05-reports-and-bundles` (a project thread uses its own)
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
Estimated hand-written lines: ~7,250. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
None yet.
