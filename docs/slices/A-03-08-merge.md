# A-03-08 Merge of two charts and the chart foreign-key registry

Status: Merged ([#207](https://github.com/HussienALfajer/shifa/pull/207), 2026-11-29) · Tier: T0 · Branch: `claude/build-slice-a-03-08-xefwvm` (cloud session branch; planned as `feat/A-03-08-merge`)
Spec: [A-03](../specs/patients/A-03-patients.md) criteria 8, 4 (merged number leads to the kept chart), 20 (merged); from A-03-01: criteria 34, 35 · Requirements: CLN-41 (merge part) · Decisions: OD-139

Last API slice of A-03, after A-03-07: it needs every table that refers to a chart.
Contract: delivers the rows of the A-03 screen contract that name this slice, each proven by a contract test (ADR-0047).

## Goal
The owner merges two charts of the same person: one file number remains, the other leads to it, nothing is deleted, and every later table that refers to a chart is merged with it.

## Plan
1. **Contracts** — `MergePreview` (both charts side by side, per identity field both values, custom fields to fill, doctors to join), `MergeRequest` (kept id, other id, chosen value per identity field, the other's file number typed back as confirmation), `PatientChart.mergedInto`; codes 409 `patient_not_active`, `merge_confirmation_mismatch`.
2. **Database** (`/db-migration`; expand only) — no new table; `patient.merged_into_id` checked to point at an active chart of the same tenant (constraint or trigger); a merged chart refused for writes in the database as well as the API.
3. **API**
   - Merge step registry: every table with a `(tenant_id, patient_id)` foreign key registers a merge step (A-03 tables: name tokens, treating doctors, field values; later specs add theirs). A start-up and test check reads the catalog and refuses a chart foreign key without a step.
   - `GET /patients/:id/merge-preview?other=` and `POST /patients/merge` (`patients.merge`, owner): one transaction locking both charts in id order; the kept chart takes the chosen identity values; empty custom fields filled from the other; doctors joined; tokens rebuilt; the other becomes `merged` with `merged_into_id`, read-only, never deleted.
   - Search and `GET /patients/:id` of a merged chart lead to the kept one (A-03-03's fixture becomes real); its file number keeps finding the kept chart. If the phones differ, the kept phone decides the family.
   - Audit `patient.merged` (both ids, chosen field keys). Cannot be undone.
4. **Web, Flutter** — none.
5. **End-to-end** — none.

Tests written first: field choice with the kept chart's value by default; custom fields filled only where empty; doctors joined without duplicates; merged chart read-only in API and database, found by its number, leading to the kept one; different phones move the family; a merged or archived chart refused (409); confirmation mismatch; concurrent merges of overlapping charts (lock order); audit row (8, 20); start-up check fails on a test table with an unregistered chart foreign key; isolation (a chart of another clinic cannot be merged).
Estimated hand-written lines: ~2,800 (contracts ~250, database ~150, registry and check ~400, merge ~800, tests ~1,200).

## From A-03-01 (re-plan, 2026-11-27)
- Where this file's earlier plan names a route, field or code differently, the [contract](../specs/patients/A-03-screen-contract.md) wins. Superseded names: `POST /patients/merge` → `POST /patients/:keepId/merge`; `merge-preview?other=` gains `keep`; no typed-back file number: the confirmation is the question naming both file numbers, so `merge_confirmation_mismatch` and its test are dropped. The picker's `forMerge: true` never returns merged charts and returns archived ones only on an exact file number. This slice also owns the merged summary row (`mergedInto`, every `allowed` false).
- Contract rows ([contract](../specs/patients/A-03-screen-contract.md)): `excludeId` and `activeOnly` in `POST /patients/search` (the merge picker); `GET /patients/:id/merge-preview` (older chart kept by default, differences only, filled fields, joined doctors); `POST /patients/:keepId/merge` (`choices`, `expectedUpdatedAt` for both, 409 `stale` and `patient_not_active`, the other phone as second phone); the merged number in search (`mergedFileNumber`).
- Criteria added: 34, 35.
- Components: none (API slice).
- New estimate: ~2,990 (contracts ~280, database ~150, registry and check ~400, preview and merge ~920, tests ~1,240).

## Stopped at
Built: contracts, database, API (all layers of the plan); reviewed. Web, Flutter and end-to-end: none (UI in A-03-10).

## What was built
- **Contracts** (`packages/contracts/src/patient-merge.ts`): `MergeField` (nine identity fields; `birthDate` carries its estimate flag), `MergePreviewQuery` (`other`, `keep`), `PatientMergePreview` (cards with `createdAt`, `branchName`, `readCount`; `differences[]`, `sameCount`, `fieldsFilled[]`, `doctorsJoined[]`, `familyPhone`, `expectedUpdatedAt`), `PatientMergeRequest` (`otherId`, `choices`, `expectedUpdatedAt`), `PatientMergeResult` (the summary with `mergedFileNumbers[]`); error code `patient_not_active` (Arabic message added); `excludeId` and `forMerge` on `PatientSearchRequest`. Change reported to the owner: each `birthDate` difference also carries `keepEstimated`/`otherEstimated`, so the RadioGroup can show «~» (additive; the drawing's row shows the age with «~» already).
- **Database** (migration `20261129111926_a03_patient_merge`, expand, custom SQL; no table or column): trigger `patient_merge_guard` (a merged chart's row is never updated again, 23514 `patient_merged_read_only`; a chart becomes merged only into an active chart of its clinic, 23514 `patient_merged_into_active`), trigger `patient_merged_child_guard` on `patient_name_token`, `patient_treating_doctor`, `patient_field_value` (no new or changed row of a merged chart; deletes stay allowed for merge steps and the field purge). Invoker functions, no SECURITY DEFINER. Rollback: drop the four triggers and two functions (in the migration header). `chartForeignKeys(db)` reads the chart foreign keys from `pg_constraint`.
- **API** (`modules/patients/merge*.ts`, `fields/field-merge.ts`): the merge step registry (name tokens dropped, doctors joined once, field values moved where the kept chart is empty, the rest deleted) and `assertMergeStepsRegistered`, run at start-up in `main.ts` after the setting check; `GET /patients/:id/merge-preview` (older chart kept by default; one `patient.chart_viewed` row per chart, no field values in it) and `POST /patients/:id/merge` (`patients.merge`, owner): one transaction, both charts locked in id order, 409 `patient_not_active` then 409 `stale`, steps, the other chart merged (it releases a previous number the kept chart takes), the kept chart takes the chosen identity, the kept phone decides the family (the left-behind contact phone becomes the second phone when there is none; a holder merged on the chosen phone hands the mark over), tokens rewritten, audit `patient.merged` (`mergedId`, `fields` taken: keys only). A merged chart's summary: `mergedInto` (visibility applied, A-03-07 security review I1), every `allowed` false (A-03-07 review N5), fields of the kept chart; the name-key backfill skips merged charts. Search: `forMerge` (403 without `patients.merge`; archived charts only on an exact file number), `excludeId`.
- Route matrix rows: `GET /patients/:id/merge-preview` and `POST /patients/:id/merge`, owner only.

## Evidence
- Tests written first and locked: `apps/api/test/patients/merge.test.ts`, `merge-rules.test.ts`, `merge-steps.test.ts`, `packages/db/test/patient-merge.test.ts`; red for the right reason (404 routes, no trigger), then 24 + 4 green.
- Review tests (not locked): `apps/api/test/patients/merge-review.test.ts` (7 cases: B1, N1, N2, N4, N8, M2, L3). All merge tests: API 31 passed, database 4 passed.
- Locked-test changes, none to an assertion: `patient-merge.test.ts` error helper's type gained `constraint` (owner's approval in the session, file unlocked for that one line and locked again); Biome's import sort in `merge-rules.test.ts` and ESLint's `--fix` braces in `merge-steps.test.ts` (formatter and lint autofix only).
- `verify` (fast, affected; Docker in the session): all green on the final tree (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, e2e). Earlier runs found the Dart fixture decoder, the error-code fixture, the OpenAPI production path list, the support-session sample (`other`) and the route-matrix samples for the new routes; all fixed. CI's `verify (full)` is the merge gate.
- Reviewer: B1 fixed (a merged chart's summary shows no custom field values; they were the kept chart's, read without a row on it); N1 fixed (a taken previous number swaps, both still find the kept chart); N2 fixed (the second phone is never the contact phone); N4 fixed (`mergedInto` follows the chain); N6 fixed (the merge guard also checks inserts); N8 tests added; N3, N5, N7, N9 in the backlog.
- Security reviewer: M1 fixed (as B1; the merged chart's own read history in the backlog); M2 fixed (the kept chart's implicit changes are audited as an edit: `patient.edited` with `secondPhone`, `relation` and the filled field keys, `patient.doctors_changed` with the joined doctors); L1 fixed (both triggers lock the chart they check `FOR SHARE`); L2 fixed (`search_path` pinned, `public.patient`); L3 partly (the preview's read rows tested; support and override paths in the backlog); I1–I4 in the backlog.

## Notes for the next session
- From A-03-03: `patient_name_token_patient_fk` is a chart foreign key: register its merge step (the merged chart's tokens are deleted; the kept chart's are rewritten with `writeNameKey` when the chosen name parts change). Search already answers a merged chart's file or previous number with the kept chart and `mergedFileNumber`; add `excludeId` and `forMerge` to `PatientSearchRequest`.
- From A-03-06: `patient_field_value_patient_fk` is a chart foreign key (there is no separate search table: the search key is a column of the value row). Its merge step: for each field, keep the kept chart's value, else move the other's row (`patient_id` to the kept chart; its `search_key` stays valid); delete the rest of the other's rows. Values are read through `chartFieldsOf` only; a merged chart's `fields` follow its kept chart's summary.
- Later specs (A-04 appointments, A-05 queue, A-06 invoices, A-07 visits) each register a merge step for their chart foreign key; the start-up check enforces it.
