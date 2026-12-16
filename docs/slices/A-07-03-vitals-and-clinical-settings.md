# A-07-03 Vitals, reference ranges and clinical settings

Status: Planned · Tier: T0 · Branch: `feat/A-07-03-vitals-and-clinical-settings`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 2 (open on first vitals), 8–10, 21 (the setting only), 28, 29 · Requirements: CLN-06, CLN-32, CLN-37 · Decisions: OD-214, OD-233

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

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The decimal field component (A-07-10) is the client side of these decimal strings.
