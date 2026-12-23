# A-08-02 Drug list, clinic drugs and search

Status: Planned · Tier: T0 · Branch: `feat/A-08-02-drug-lists-and-clinic-drugs` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 1–4, 35, 36 · Requirements: CLN-16, CLN-37, PLT-15 · Decisions: OD-10, ADR-0034, A-07 criteria 60, 61

## Goal
The doctor finds a drug by an Arabic or Latin, generic or trade name, from their favourites, recent drugs, the clinic's own and the platform's list (once its reviewed version is enabled), and adds a clinic drug that works from the first day.

## Plan
1. Contracts — `clinical-drugs` (drug with `source` `platform`/`clinic`, strength, form, route, group, trade names, special-prescription mark; search in a POST body; start list; clinic drug create, edit, archive); the clinical lists' keys gain `drugs`, `rx_templates`, `report_wording`.
2. Database — the lists' check constraints widened (`clinical_list_review`, `clinical_list_change`); tenant tables `clinic_drug` (never deleted, unique on the normalised name, strength and form while active) and `doctor_drug_favourite`. FORCE RLS, classification, isolation cases. The platform content stays in code (`@shifa/clinical-templates`: `drugs/`, versioned and frozen, ~400 entries in our own wording from the Ministry's tenth edition, each with a group; our group table; platform prescription templates; report wording).
3. API — search, start, favourites, clinic drugs (`clinical.setup.manage`, or the doctor who added it), all in `modules/clinical` behind `clinical.notes.write`; the admin routes of A-07-04 serve the three new lists unchanged in shape. Recent drugs are read from issued prescriptions, so they arrive with A-08-05.
4. Web — none (A-08-14, A-08-15).
5. Flutter — none.
6. End-to-end — none.

Tests written first: the list's unit tests (unique ids, a group for each entry, published versions frozen); the search golden set in Arabic and Latin; hidden until enabled; 409 `duplicate_drug`; who may edit and archive; route matrix; isolation cases.
Estimated hand-written lines: ~4,050, plus ~900 lines of seed data counted apart.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة» start list, search, favourites; Shifa's templates; report wording; «أدوية العيادة»; every admin row.
- Spec criteria added or amended: 2, 45 (Shifa's), 42 (dose on a favourite), 54, 57, 58.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The list stays hidden until a named pharmacist reviews it (OD-10); nobody is named yet. No ATC code may enter the repository (criterion 1).
