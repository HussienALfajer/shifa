# A-07-05 History, alerts and the chart's clinical summary

Status: Planned · Tier: T0 · Branch: `feat/A-07-05-history-alerts-and-chart-summary`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 14–16, 28, 29 · Requirements: CLN-01 (alerts, problems, medications and visits cards), CLN-02, CLN-03 (visits; attachments in A-07-09), CLN-12, CLN-13 (source field) · Decisions: OD-106, OD-229

## Goal
The assistant and doctor keep the chart's history (allergies or «لا حساسية معروفة», chronic diseases, medications with «مضاد تخثر», surgeries, family and social notes, pregnancy) edited with history and ended, never deleted; alert chips and the summary cards and timeline reach every viewer of clinical content and nobody else.

## Plan
1. Contracts — `clinical-history` schemas per type (source clinic or self-reported, recorder, date, «تنبيه» flag), alert chips, chart summary (alerts, active problems, current medications, last visits), timeline page with type and doctor filters.
2. Database — `history_item` (type, payload by type, source, state active/ended with reason) and `history_item_revision` (append-only before/after); pregnancy with expected date (chip hidden after it). FORCE RLS, isolation cases; the A-03 merge moves items.
3. API — create, edit (a revision row), end «لم يعد قائماً» with reason; «لا حساسية معروفة» exclusive with active allergies; alerts endpoint; summary and timeline reads (attachments join in A-07-09); `clinical.notes.view` required for every read, the receptionist gets 403 and no chips; «my patients only».
4. Web — none (A-07-13).
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of each type's create/edit/end with revisions, sources, NKDA rule, pregnancy chip expiring, alert chips for viewers and absent for the receptionist and accountant, timeline filters, merged chart; route matrix; isolation cases; audit rows; leak test.
Estimated hand-written lines: ~3,700.

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Medication stays free text until A-08's catalogue; keep the payload shape open for a catalogue id.
