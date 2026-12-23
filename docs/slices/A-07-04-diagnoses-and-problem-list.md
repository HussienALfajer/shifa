# A-07-04 Diagnoses, the curated list and the problem list

Status: Merged ([PR #299](https://github.com/HussienALfajer/shifa/pull/299)) · Tier: T0 · Branch: `feat/A-07-04-diagnoses-and-problem-list`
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
Estimated hand-written lines: ~4,400 (plus ~600 lines of seed data; two checkpoints: diagnoses and problems, then the platform lists framework); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): the picker (`GET /clinical/diagnoses/start` with the patient's problems first, `POST /clinical/diagnoses/search` with match ranges, add with `commandId` and 409 `duplicate_diagnosis`, change and remove on the visit, favourites under `/me/diagnosis-favourites`), `POST /clinical/problems/:id/resolve`, and every «القوائم السريرية» row: `GET /platform/clinical-lists`, versions, items, `diff`, `review`, `enable`, `hide`, for all four lists (diagnoses here; allergens, phrases and ranges register their versions from A-07-05, A-07-06 and A-07-03).
- Spec criteria added: 37 (free text while the list is not live), 39 (offline additions and duplicates), 40 (problems first; `lateral` items only ask the side), 60 (one live version, review recorded on the platform, enable and hide with a reason, a saved diagnosis keeps its version), 61 («ما تغيّر»).
- Components: none (GroupedPicker in A-07-10).

## As built (2026-12-23)
- **Content in code, decisions in the database.** A list's versions live in `@shifa/clinical-templates` (frozen by a content hash), not in item tables: `clinical_list_review` (once per version) and `clinical_list_change` (append-only; the newest row says which version is live or that the list is hidden) hold what the super admin decided. The plan's `diagnosis_list_version` and `diagnosis_list_item` were dropped. The API module is `clinical-lists`.
- **The list `2026.1`:** 412 common diagnoses, Arabic and English names in our words, each code checked against WHO's ICD-10 2019 browser. It is hidden from every clinic until the super admin records a clinical adviser's review and enables it.
- **Search** runs in memory over the live version: every typed word must start a word of the Arabic or the English name (spelling folded, «ال» optional), or the text is a code with or without its dot. Codes first, then names that begin with it, then shorter names.
- **The same diagnosis twice** in a visit is refused by code or by folded name, free text against list names too.
- **A code stays usable** once its version was enabled: a device's offline additions and favourites are saved while the list is hidden or replaced.
- **Vital ranges follow the lists' framework:** the first published version is in force until the super admin enables one; a later one reaches clinics when enabled and waits for the owner; hiding the list, before any enabling too, leaves the clinic's own ranges only.
- **Resolving a problem** is open to any doctor who sees the chart, from the day it was recorded to today in the recording visit's branch. A doctor whose `clinical.notes.view` was switched off neither sees nor resolves problems, as with visits.
- **`inVisit` in a search** is only for the visit's own doctor, who opened it through the audited read; another doctor's `visitId` answers 403.
- **A merge** moves the problems with an audit row each (`clinical.problem_moved`); a chart merged away answers the picker with the kept chart's problems.
- **At most 50 diagnoses** in a visit (`diagnosis_limit`), so that comparing them stays quick.
- A draft with a diagnosis counts as written: it no longer follows its appointment to another doctor.
- Migrations: `20261223031455_a07_diagnoses` (tables), `20261223031458_a07_diagnosis_policies` (row security, grants).

## Stopped at
Merged (2026-12-23).

## Evidence
- Slice tests: search golden set, diagnoses, favourites and problems, platform lists, leak test, route matrix, table access and isolation cases pass.
- `verify` (affected packages, 2026-12-23): passes. Its first run found calendar days sent as a `date` format, which the Dart client turned into timestamps; they are `CalendarDate` now as elsewhere.
- `reviewer` and `security-reviewer` (2026-12-23): two blocking findings, found by both and fixed with tests (problems open to a doctor without `clinical.notes.view`; `inVisit` of another doctor's visit without an audit row). The other findings are fixed too: hiding the vital ranges before any enabling, a typed «ال» in the bold range, an emoji reason, the merge's audit rows, a merged chart's problems, the limit per visit, a test of the visit's signal.

## Notes for the next session
- Signing (A-07-07) adds the visit's active diagnoses to `chart_problem` (`since`: the visit's day in its branch) and must make a signed visit's diagnoses immutable in the database too.
- A merge moves problems as they are; the same problem on both charts then shows twice (A-07-05 decides how the summary joins them).
- A-07-05 (allergens) and A-07-06 (phrases) register their versions in `apps/api/src/modules/clinical-lists/content.ts`.
