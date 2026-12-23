# A-08-08 Sick leave, medical report and referral letter

Status: Planned · Tier: T0 · Branch: `feat/A-08-08-medical-reports` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 19–22, 33, 35–37 · Requirements: CLN-21, CLN-22, PLT-15, PLT-32 · Decisions: ADR-0009, OD-144

## Goal
A doctor starts a report from a visit or the chart, finds it filled from the record, edits it, issues it and corrects it only by a replacement.

## Plan
1. Contracts — `clinical-reports` (draft per type, prefill, issue, cancel, replace through A-08-05's shapes).
2. Database — `report_draft` (type, template `url|version`, answers, version); issued reports are `clinical_document` rows. FORCE RLS, isolation case.
3. API — three definitions in the template engine (A-07 criterion 5); prefill from the visit sections the doctor picks, diagnoses, medications and allergies; inclusive end day; a start before the issue day warns; the diagnosis on a sick leave off by default; custom fields marked for print, never sensitive ones or those the doctor may not view; A4 templates with goldens.
4. Web — none (A-08-13).
5. Flutter — none.
6. End-to-end — none.

Tests written first: each type's prefill; the end day over month and year ends; numbering per type; replaced number printed; custom fields sensitive, hidden and allowed; goldens of the three reports on one and two pages; isolation case.
Estimated hand-written lines: ~4,300 (goldens counted apart).

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): every row of «التقارير».
- Spec criteria added or amended: 47, 48, 50.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Report wording suggestions are the clinical list of A-08-02 and stay hidden until reviewed.
