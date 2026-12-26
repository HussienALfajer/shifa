# A-07-03 Vitals, reference ranges and clinical settings

Status: Done (#297, 2026-12-23) · Tier: T0 · Branch: `claude/project-thread-yxmcue`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 2 (open on first vitals), 8–10, 21 (the setting only), 28, 29 · Requirements: CLN-06, CLN-32, CLN-37 · Decisions: OD-214, OD-233, OD-247

## Goal
The assistant records vitals from the queue card or the visit; values are exact decimals, BMI is computed with its formula version, implausible values are refused and out-of-range ones marked by age band; the owner edits the ranges and the unsigned period.

## Plan
1. Contracts — `clinical-vitals` schemas (values as decimal strings; range marks; trend), `clinical-settings` schemas.
2. Database — `vital_set` (visit, time, recorder, `numeric` columns per vital, BMI with formula version and inputs), `vital_range` per tenant (vital × age band, low/high) over platform defaults with review metadata (reviewer, date, source; CLN-37); setting `clinical.unsigned_after_hours` (4–72, default 24) in the cascade. FORCE RLS, isolation cases.
3. API — a pure vitals module (plausible limits, age band from date of birth or the estimated one, range mark, BMI v1 with decimal.js; never floats; `no-float` lint on the module); `POST /clinical/visits/:id/vitals` (opens the visit for today's appointment when none is open), `POST /queue/entries/:id/vitals` from the card, edit while draft; trend read over the last visits; `GET/PUT /clinical/settings` (`clinical.setup.manage`; support reads). 400 `vital_implausible` with the field.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Tests written first: unit tests of BMI, limits, age bands (under 1, 1–17, 18+, estimated age) and marks; decimal round trip (37.9 stays "37.9"); API tests of the first vitals opening the visit, several sets per visit, owner ranges overriding defaults, implausible refusal, trend; route matrix; isolation cases; audit rows.
Estimated hand-written lines: ~3,800; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «العلامات الحيوية» (`GET /clinical/vitals/context`, `POST /clinical/vitals` with `commandId` for the offline replay, `vital_implausible` with `fields[]`, scale errors), «الإعدادات السريرية» (`GET`/`PUT /clinical/settings`, `accept-platform-version`, `GET /clinical/settings/changes` from the audit table), `vitalsTrend` in the chart summary, the `vital_ranges` list's versions on the platform lists routes of A-07-04.
- Spec criteria added: 43 (vitals offline, `syncedLate`), 44 (no BMI category under 18), 45 (previous value and five-set trend; the decimal slip is client-only), 56 (ranges apply to new readings, the mark stored with the reading, the platform version waits for the owner, child bands unmarked until reviewed or set).
- Components: none (VitalTile and DecimalField in A-07-10).

## Build decisions (2026-12-23)
- **Whole tenths, not decimal.js**: a value has at most one decimal place, so the engine (`@shifa/clinical-templates`, `vitals.ts`) computes on `bigint` tenths: exact, no dependency, and the dialog runs the same code. BMI v1 rounds half up to one place.
- **Marks are stored with the reading** (criterion 56): BMI with its formula version and category, the age band, each value's mark and the ranges' version. A later change of ranges or formula changes no past reading.
- **Correcting a set** (criterion 10) is `PUT /clinical/vitals/:id`, which the contract lacked: whole set, `expectVersion`, 409 `stale`; the replaced values and the marks the screen showed go to `vital_set_revision`; the marks of the whole set follow the ranges in force now.
- Who records: `clinical.intake.write` in the visit's branch, on any draft of it (the assistant takes them for every doctor), seeing the chart; never a support session. A visit the member may not reach is 404.
- The first set of an arrived appointment of today (`waiting`, `in_room`, `done`) opens its visit in the same transaction. A draft whose doctor wrote nothing still follows its appointment to another doctor with its vitals.
- `takenAt`: at most five minutes ahead of now, never before the visit's day. `syncedLate`: the device's time is over two minutes old on arrival. A set kept offline that names a chart merged since lands on the kept chart.
- Systolic must be above diastolic; every implausible value is answered with its limits, and no answer, log or audit row carries the value.
- **Platform ranges are versions in code**, frozen by hash; a clinic follows the newest until its first vitals or save fixes the one it has, and a later one waits for the owner. Adult values `2026.1` are published without a reviewer (OD-247); under 18 is `pending_review`, BMI there `not_classified` and cannot be set.
- The change log reads the audit rows (`clinical.settings_changed`, one per range or setting), by a partial index; the clinic's settings are no patient's data, so the bounds are in the row.
- Reading the dialog's context writes `clinical.chart_viewed` (`part: vitals`), since it shows the chart's previous values. They are the chart's last five sets over the clinic's branches, for any holder of `clinical.intake.write` who may see the chart, as the contract says (improvement 12): the comparison is what catches a mistyped value, so it depends neither on the visit's branch nor on `clinical.notes.view`.

## Migrations (expand)
- `20261223023754_a07_vitals` (generated): `vital_set`, `vital_set_revision`, `vital_range`, `clinical_setup`; the partial index of `audit_event` behind the change log; two command kinds.
- `20261223023757_a07_vital_policies` (custom): RLS and grants (no DELETE; revisions append-only).
- Rollback: only the clinical module uses the tables; a contract migration drops them, the index and the two command kinds.

## Evidence
- Slice tests: `packages/clinical-templates/test/vitals.test.ts`, `apps/api/test/clinical/` (`vitals-record`, `vitals-context`, `vitals-correct`, `clinical-settings`), the clinical leak test with vitals; registries: route matrix, support matrix, table access, OpenAPI paths, settings catalogue, isolation cases, privileges, response fixtures in both clients. Written after the code; they found that paging the change log lost rows of one save (times finer than a JavaScript date), fixed by comparing in the database.
- `verify` (2026-12-23, affected packages): the first run failed in `api-client-ts`, whose fixture test did not know the calendar-date format; fixed, and the second run was all green (format, scripts, drift, typecheck, lint, tests; 22 minutes).
- Reviewer and security-reviewer findings fixed: an owner who is also a doctor sees every chart in the dialog; vitals kept offline follow a chain of merges; a repeated command writes a read row; the chart is locked before its appointment; a settings save waits for a set being marked, and its audit row names the version; a correction keeps the replaced marks; the float lint covers the vitals code; the leak test finds unquoted values too. Deferred to the backlog: the queue's signal on the first vitals, a bound on `deviceTime`. The database's own guard of a signed visit's vitals is A-07-07's.

## Notes for the next session
- `setsOfChart` (`vitals-store.ts`) gives the five-set trend for the chart summary (A-07-05). Signing (A-07-07) must refuse vitals on a signed visit in the database too.
- `clinical.unsigned_after_hours` is stored and edited here; its use («بانتظار التوقيع») comes with A-07-07.
