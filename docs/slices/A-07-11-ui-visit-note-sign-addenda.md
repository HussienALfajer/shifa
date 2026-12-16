# A-07-11 UI code 1: the visit, note, signing and addenda

Status: Planned · Tier: T0 (clinical record integrity) · Branch: `feat/A-07-11-ui-visit-note-sign-addenda`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens «الزيارة», «ملحق», «عباراتي»; criteria 1–7, 19, 20, 29 on screen · Requirements: CLN-04, CLN-05, CLN-08, CLN-24 to CLN-26 · Decisions: ADR-0046, ADR-0047

## Goal
The doctor opens Reem's visit from «التالي» or the chart, writes the SOAP note with phrases, «عباراتي» and «نفس الزيارة السابقة», sees «يُحفظ…/محفوظ» and the conflict with both texts, signs, and reads a signed visit with its addenda; «زيارة بدون موعد» from the chart.

## Plan
1. Check the A-07-01 drawings and contract rows against the built API (A-07-02, A-07-06, A-07-07); a mismatch is fixed in the API, never in the client.
2. Web — route and screen «الزيارة» (header with alert chips and state, note sections rendered from `@shifa/clinical-templates`, autosave at most 3 s after typing stops, conflict view, sign with refusal states, signed read-only, addendum dialog, «عباراتي» manager), entry from «دوري»'s «التالي» and the chart; `allowed` drives every action; desktop, tablet, phone.
3. Flutter — none.
4. End-to-end — journey: doctor «التالي» → note with a phrase and «نفس الزيارة السابقة» → sign; addendum by a second doctor; screenshots against the real backend compared with the drawings.

Tests written first: page tests per state (saving, saved, conflict, signed, refused, no permission, error), the 3-second debounce, `allowed` hiding actions; the two journeys.
Estimated hand-written lines: ~4,400 (two checkpoints: the note with autosave and conflict, then signing and addenda); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): every «الزيارة» row except vitals, diagnoses, services and follow-up (A-07-12); «الملحق»; «عباراتي».
- Spec criteria on screen: 30, 31, 32, 34, 35, 38, 41, 62.
- Components: NoteSection, AlertChip (A-07-10).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Vitals, diagnoses, services and follow-up blocks are placeholders here and filled by A-07-12; offline drafting is A-07-15.
