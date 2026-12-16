# A-07-02 Visit core, template engine and the note draft

Status: Planned · Tier: T0 · Branch: `feat/A-07-02-visit-core-and-template-engine`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 1–5, 7, 28, 29 (visit rows) · Requirements: CLN-04, CLN-05, CLN-08, CLN-27, CLN-28, CLN-29, PLT-44, PLT-47 · Decisions: ADR-0047, OD-140, OD-227, OD-228, OD-229

## Goal
A visit opens by itself when the patient enters the room (or on first vitals or attachment), or by hand «زيارة بدون موعد»; the doctor's note is a versioned response to the core template, saved as a draft with a version and refused when stale; every open and write is audited and every answer says what the member may do.

## Plan
1. Contracts — `clinical-visit` schemas (visit, visit type, state, `allowed`), the note response (`templateRef` `url|version`, items by `linkId`), 409 `stale_visit` with the server text.
2. Database — `visit` (chart, doctor member, branch, optional appointment unique, type, state draft/signed, version, timestamps; FORCE RLS, isolation cases, classification entries), `visit_note` (response JSON, template ref, version). Expand only. The A-03 chart merge moves visits.
3. API — new package `@shifa/clinical-templates`: the engine (definitions in code, published versions frozen by a content hash file checked in a test, `linkId` registry refusing reuse with a new meaning, render of any stored response by its own version) and `shifa:core/visit-note` v1 (chief complaint, present illness, examination, assessment, plan, follow-up advice). Module `src/modules/clinical/`: open on A-05's «في الغرفة» move inside its transaction, reuse on return, manual visit (today, active branch, self), one visit per appointment, treating doctor added (PLT-44), cancelled or no-show keeps a visit with content; `GET /clinical/visits/:id` (writes one `clinical.visit_viewed`), `PUT …/note` with `expectVersion`; «my patients only» (A-03 criterion 11). Permission keys `clinical.intake.write`, `clinical.notes.write`, `clinical.attachments.upload`, `clinical.setup.manage` with role defaults (spec table; `clinical.notes.write` needs a doctor role). `allowed` computed from member, state and support session. Audit rows with before/after in the protected table; no clinical text in logs (leak test).
4. Web — none (A-07-11).
5. Flutter — none.
6. End-to-end — none.

Tests written first: engine unit tests (frozen hash fails on a change, `linkId` reuse fails, an old response renders identically after v2 is published in the test); API tests of auto open on «في الغرفة», reuse on «أعِده للانتظار»/«تراجع», manual visit, one per appointment, treating doctor, «انتهى» without signing, cancelled with content; 409 `stale_visit`; route matrix rows; isolation cases; audit rows (view and write); leak test.
Estimated hand-written lines: ~4,500 (two checkpoints: engine and package, then visit routes); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «الزيارة» open and read (`POST /clinical/visits`, `GET /clinical/visits/:id`, `GET /clinical/visits/by-appointment/:appointmentId`), the note save `PUT /clinical/visits/:id/note` with a version per section and 409 `stale_visit` returning only the conflicting sections, read-only for another doctor, cancelled or no-show with content, support session, the `clinical.visit` realtime signal, the shared `Visit`, `Section` and `PatientHead` shapes and the `allowed` keys.
- Existing API: A-05's move to the room and «التالي» open the visit in the same transaction; `QueueEntry.visit`; `GET /auth/session` gains the four `clinical.*` keys; A-03's `GET /patients/:id/reads` lists the clinical view rows.
- Spec criteria added: 30 (a draft after «التالي»), 31 (conflict per section), 32 (reason for visit as a hint), 62 (the template package on the client), 63 (privacy of the routes).
- Components: none.

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Re-estimated at A-07-01 checkpoint 4 with its contract rows.
