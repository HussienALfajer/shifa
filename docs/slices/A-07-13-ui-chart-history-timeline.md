# A-07-13 UI code 3: the chart's clinical summary, timeline and history editors

Status: Planned · Tier: T1 · Branch: `feat/A-07-13-ui-chart-history-timeline`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens chart summary cards, timeline, history editor; criteria 14–16 on screen · Requirements: CLN-01, CLN-02, CLN-03, CLN-12, CLN-13 · Decisions: OD-106, OD-229

## Goal
Every viewer of clinical content sees alert chips on the chart and every clinical header, the cards (alerts, active problems, current medications, last visits) and the timeline with filters; the assistant and doctor keep the history per type with edits and ending; the receptionist sees only «إرفاق ملف».

## Plan
1. Check the drawings and contract rows against A-07-05 (and A-07-04's problems).
2. Web — chart summary cards on A-03's chart, alert chips in clinical headers, timeline with type and doctor filters (attachments join in A-07-14), history editors per type (NKDA, «مضاد تخثر», pregnancy with expected date, «تنبيه», self-reported label, revisions, «لم يعد قائماً»), merged chart link.
3. Flutter — none.
4. End-to-end — journey: assistant records an allergy → chip on the doctor's visit header; receptionist sees no clinical content; screenshots compared with the drawings.

Tests written first: page tests per state (empty, items, ended, no permission, error); the journey.
Estimated hand-written lines: ~3,900; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «ملف المريض · السجل السريري» (cards, the trend card, the timeline with the row brief, merged, toggle off, reception) and «التاريخ المرضي» (every editor, revisions, end, confirm, reviewed, common allergens).
- Spec criteria on screen: 33, 46, 47, 48, 49, 50, 51.
- Components: AlertChip, VitalTile (A-07-10).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
