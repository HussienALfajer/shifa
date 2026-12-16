# A-07-12 UI code 2: vitals, diagnoses, services, follow-up and «بانتظار التوقيع»

Status: Planned · Tier: T0 (money lines; clinical values) · Branch: `feat/A-07-12-ui-vitals-diagnoses-services`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens «العلامات الحيوية», diagnosis picker, services, «موعد متابعة», «بانتظار التوقيع»; criteria 8–13, 17, 18, 21 on screen · Requirements: CLN-06, CLN-07, CLN-09 to CLN-11, CLN-32 · Decisions: OD-214, OD-235

## Goal
The assistant records vitals from the queue card (BMI, «مرتفع»/«منخفض», implausible errors, trend); the doctor picks diagnoses, adds services that reach reception's «بانتظار الدفع اليوم», books a follow-up, and works through «بانتظار التوقيع» with its count on «دوري».

## Plan
1. Check the drawings and contract rows against A-07-03, A-07-04, A-07-06 and A-07-07.
2. Web — vitals dialog with the decimal field (A-07-10) from the queue card and the visit, trend sparkline; diagnosis picker (list hidden state, favourites, recent, free text, laterality, certainty) and active problems with resolve; services block (prices only with `billing.view`) and removal; follow-up through A-04's booking prefilled; «بانتظار التوقيع» list and the «دوري» count; the owner's per-doctor count.
3. Flutter — none.
4. End-to-end — journey: assistant vitals from the queue card → doctor diagnosis and service → reception sees the line in «بانتظار الدفع اليوم» → sign; screenshots compared with the drawings.

Tests written first: page tests per state (implausible, marks by band, hidden list, prices hidden, issued invoice gets a new draft, empty unsigned list); the journey.
Estimated hand-written lines: ~4,300 (two checkpoints: vitals and the picker, then services, follow-up and «بانتظار التوقيع»); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «العلامات الحيوية», «منتقي التشخيص», the visit's services and follow-up rows, «بانتظار التوقيع» with the quick review and the owner's view.
- Spec criteria on screen: 36, 37, 39, 40, 42, 44, 45.
- Components: DecimalField, GroupedPicker, VitalTile (A-07-10).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
