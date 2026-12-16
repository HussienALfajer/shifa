# A-07-04 Diagnoses, the curated list and the problem list

Status: Planned · Tier: T0 · Branch: `feat/A-07-04-diagnoses-and-problem-list`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 11–13 (problem list filled at signing by A-07-07), 28, 29 · Requirements: CLN-09, CLN-10, CLN-11, CLN-37 · Decisions: ADR-0034, OD-17, OD-230

## Goal
The doctor picks a diagnosis from a curated Arabic list (once the super admin enables its reviewed version), their favourites, their recent ones or free text, with laterality and certainty; problems on the chart are active or resolved with a date.

## Plan
1. Contracts — `clinical-diagnoses` schemas (list item or free text, code system `ICD-10` and version, laterality, certainty, status), search results, the admin list schemas.
2. Database — platform tables (no tenant): `diagnosis_list_version` (version, review metadata, enabled flag) and `diagnosis_list_item` (Arabic and English names, code, search key from ADR-0034's normaliser); tenant tables `visit_diagnosis`, `chart_problem` (active/resolved, resolved date, source visit), `doctor_diagnosis_favourite`. FORCE RLS on tenant tables, isolation cases. Seed: ~300 general diagnoses with Arabic names written by us, reviewer and date fields empty until review (synthetic content, counted apart).
3. API — search (Arabic-normalised over both names and the code, list hidden while no version is enabled), favourites, recent (from the doctor's own visits), add/edit/remove a visit diagnosis while draft, resolve a chart problem; admin web routes `@PlatformAdmin`: list versions, review metadata, enable a version (audited).
4. Web — none (admin screen in A-07-15).
5. Flutter — none.
6. End-to-end — none.

Tests written first: search golden set with Arabic variants (hamza, taa marbuta, alef maqsura) and codes; API tests of the hidden list until enabled, free text, laterality as its own field, favourites and recent, resolve; admin enable audited; route matrix; isolation cases.
Estimated hand-written lines: ~3,600 (plus ~600 lines of seed data).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The problem list is filled from active diagnoses at signing (A-07-07); this slice gives the table and resolve.
