# A-07-07 Sign, lock, extraction, addenda and «بانتظار التوقيع»

Status: Planned · Tier: T0 (clinical record integrity) · Branch: `feat/A-07-07-sign-lock-and-addenda`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 13 (problem list at signing), 19–21, 28, 29 · Requirements: CLN-24, CLN-25, CLN-26, CLN-31 · Decisions: OD-228, OD-234

## Goal
Only the visit's doctor signs, online, a visit with a chief complaint or a diagnosis; signed content never changes (409 `visit_signed`, also enforced in the database); corrections are addenda by any doctor who may view the chart; old drafts are listed for signing.

## Plan
1. Contracts — sign request and answer, addendum (text, reason correction/late entry/result/other), unsigned list, per-doctor counts for the owner.
2. Database — `visit.signed_at/signed_by`, a guard trigger refusing any change to a signed visit's note, vitals, diagnoses and services rows; `visit_addendum` (append-only); `observation` and `condition` rows extracted at signing (CLN-31). FORCE RLS, isolation cases.
3. API — `POST /clinical/visits/:id/sign` (doctor only, online, content rule, one transaction: lock, extract vitals and diagnoses, active diagnoses to «المشكلات النشطة»); every A-07-02 to A-07-06 write answers 409 `visit_signed` on a signed visit; addenda; `GET /clinical/unsigned` (drafts older than `clinical.unsigned_after_hours`) and its count on «دوري»'s read; owner counts per doctor (a departed doctor's drafts stay listed, nobody else signs).
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of sign rules (other doctor 403, empty 422, offline n/a), every write after signing 409 (route by route, and a direct SQL update refused by the trigger), extraction rows, problem list, addenda by another doctor and refused for the assistant, unsigned list by the setting and the «دوري» count; route matrix; isolation cases; audit rows.
Estimated hand-written lines: ~3,400.

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Attachments after signing are allowed and marked (A-07-09); the trigger must not cover them.
