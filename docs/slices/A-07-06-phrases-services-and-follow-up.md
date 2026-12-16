# A-07-06 Phrases, «نفس الزيارة السابقة», services and follow-up

Status: Planned · Tier: T0 (money: lines on invoices) · Branch: `feat/A-07-06-phrases-services-and-follow-up`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 6, 17, 18, 28, 29 · Requirements: CLN-07, CLN-37 · Decisions: OD-187, OD-235

## Goal
The doctor fills sections fast from platform phrases, «عباراتي» and the last signed visit; adds services that land on the appointment's draft invoice for reception; and books a follow-up in one tap.

## Plan
1. Contracts — phrases (platform seed with review metadata, doctor's own), last-visit section copy, visit services (no price without `billing.view`), follow-up prefill and link.
2. Database — `clinical_phrase` (platform, per section) and `doctor_phrase` (tenant, member, section); `visit_service` linking a visit to A-06 invoice lines; `visit.follow_up_appointment_id`. FORCE RLS, isolation cases.
3. API — phrases CRUD for the doctor; `GET …/last-visit/:linkId` (the chart's last signed visit by any doctor); services through A-06's invoice core: add to the appointment's draft (created if none; a new draft for the same patient and visit when issued; no-appointment visits get a draft too), remove a line the doctor added while its invoice is a draft, the price from the price list only; follow-up prefill (doctor, branch, type, today + interval) for A-04's booking and record the booked appointment.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of phrases, last signed visit copy (drafts ignored), services onto the draft, a new draft when issued, removal while draft and refusal after issue, prices hidden without `billing.view`, the doctor never sets a price, follow-up prefill and link; A-06's money invariants unchanged; route matrix; isolation cases; audit rows.
Estimated hand-written lines: ~3,400 (plus ~300 lines of phrase seed).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Services must reach «بانتظار الدفع اليوم» through A-06's existing read; no new billing route.
