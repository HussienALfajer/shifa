# A-07-07 Sign, lock, extraction, addenda and «بانتظار التوقيع»

Status: Merged ([#302](https://github.com/HussienALfajer/shifa/pull/302), 2026-12-23) · Tier: T0 (clinical record integrity) · Branch: `feat/A-07-07-sign-lock-and-addenda`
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
Estimated hand-written lines: ~3,800; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): `POST /clinical/visits/:id/sign` with `empty_visit` and 409 `stale`, the 409 `visit_signed` on every write, addenda with `otherReason` and `linkId` and the notice to the visit's doctor, `GET /clinical/visits/unsigned` (`overdue`, `today`, `empty`), `delete-empty`, `unsigned/by-doctor` with `active`, `unsignedCount` on A-05's `GET /queue/mine`, the `clinical.unsigned` signal.
- Spec criteria added: 38 (addenda: other reason, section, immutable, never on the device, the notice), 42 (drafts of a doctor who left, empty drafts, quick review, today's drafts).
- Components: none.

## As built (2026-12-23)
- **Signing** is one transaction: the visit and its invoices are locked; its doctor, state, version, services and content are checked; the services, vitals and diagnoses are extracted; the active diagnoses join the problem list (a provisional problem is confirmed, none is repeated); the visit turns signed. The doctor signs what they read: the request carries the visit's `version` and `servicesVersion`.
- **What is extracted** (CLN-31): `visit_service` (the services as signed, so later invoice changes do not reach a signed visit), `visit_observation` (each vital and the BMI with its LOINC code, UCUM unit and definition version, `OBSERVATIONS_2026_1`), `visit_condition`.
- **The database keeps it** (CLN-25), whoever writes, the tables' owner included: `visit_guard` lets a signed or deleted visit change only as a chart merge moves it (with the chart it came from, and a version that never goes back); `visit_content_guard` refuses any change to its note, vitals, diagnoses and extracted rows; `visit_addendum_guard` takes addenda on signed visits only. Follow-ups, invoices and attachments (A-07-09) are not covered, on purpose.
- **Addenda** by any doctor who may view the chart, append-only, with a replay-safe `commandId`. When another doctor writes one, the visit's doctor has it in `newAddenda` and in «دوري»'s `newAddendaCount` until they open the visit (OD-248); only the addenda in the answer are marked read.
- **«بانتظار التوقيع»** lists the doctor's drafts they may open: overdue by the clinic's hours, the others, the empty ones, the new addenda. The owner has counts by doctor, a doctor who left included.
- **An empty draft is deleted by its doctor**: the row stays, marked `discarded_at`, no read finds it, and its appointment may open another visit. A visit holding a service, a follow-up, or (without an appointment) any line on its own invoice is not empty.
- Migrations, both expand: `20261223064837_a07_signing` (tables, columns, the unique index of a visit per appointment rebuilt without deleted ones), `20261223064839_a07_signing_guard` (row security, grants, guards). Rollback: drop the triggers, functions and policies and revoke the grants; the tables and columns go with a later contract migration.
- Contract rows as built: see "As built, A-07-07" in the [contract](../specs/clinical/A-07-screen-contract.md).

## Stopped at
Merged ([#302](https://github.com/HussienALfajer/shifa/pull/302), 2026-12-23).

## Evidence
- `pnpm verify` (affected packages, 2026-12-23): all green; after it only this file changed.
- Isolation suite: passes, with a case for each of the five new tables.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-23): no high finding. Fixed, each with a test unless said: services reception changed after the doctor's read were signed unseen; a signed visit could move to any chart in the database, not only as a merge does; a notice's row could be changed beyond being marked seen; an "empty" visit could be deleted while its own invoice stood; one signed visit stopped the whole «احذف الفارغة». Fixed from reading the code, no test of the race: an addendum written during the doctor's read lost its notice, a follow-up booked while its draft was deleted, a deadlock of a deletion with a merge.
- Not done: the guard cannot ask the database whether the old chart was really merged into the new one; no route moves a visit otherwise.

## Notes for the next session
- A-07-09: attachments after signing are allowed and marked; the guards do not cover them. An attachment makes a draft not empty (`draftsWhere` and `visitView`).
- UI (A-07-11, A-07-12): refetch the visit before the signing confirmation and after 409 `stale`; send `servicesVersion` back as `expectServices`; show the new addenda beside «بانتظار التوقيع»; the LOINC notice belongs on the product's licences page.
