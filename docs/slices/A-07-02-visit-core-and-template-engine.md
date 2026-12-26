# A-07-02 Visit core, template engine and the note draft

Status: Done (#296, 2026-12-23) · Tier: T0 · Branch: `claude/project-thread-yxmcue`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 1–5, 7, 28, 29 (visit rows), 30–32, 62, 63 (its routes) · Requirements: CLN-04, CLN-05, CLN-08, CLN-27, CLN-28, CLN-29, PLT-44, PLT-47 · Decisions: ADR-0009, ADR-0047, OD-140, OD-227, OD-228, OD-229, OD-245, OD-246

## Goal
A visit opens by itself when the patient enters the room, or by hand «زيارة بدون موعد»; the doctor's note is a versioned response to the core template, saved as a draft section by section and refused where stale; every open and write is audited and every answer says what the member may do. (Opening on the first vitals or attachment comes with their routes, A-07-03 and A-07-09.)

## Plan
1. Contracts: `clinical-shapes.ts` and `clinical-visits.ts` (visit, sections, `allowed`, open, read, note save), 409 `stale_visit` and `visit_signed`, `QueueEntry.visit`, the `clinical.visit` signal and the token's `visitIds`.
2. Database: `visit`, `visit_section`, `visit_section_revision`, `clinical_command`; FORCE RLS, isolation cases, classification; the A-03 chart merge moves visits.
3. API: package `@shifa/clinical-templates` (definitions in code, published versions frozen by a content hash, a `linkId` registry, rendering by a response's own version) with `shifa:core/visit-note` v1; module `src/modules/clinical/`; the queue's moves into the room open the visit; four permission keys.
4. Web, Flutter, end-to-end: none (A-07-11).

## Contract rows
[Contract](../specs/clinical/A-07-screen-contract.md): «الزيارة» open, read and typing, the realtime signal, the shared `Visit`, `Section` and `PatientHead` shapes, change 1 of A-05. Corrected in this slice against the real A-05 routes: a patient enters the room through «التالي», a chosen call, an undo or a reopen (there is no `/move`).

## Build decisions (2026-12-23)
- **Sections are rows, not one JSON response**: each has its own version (criterion 31), so a save locks the visit and writes only what changed. Every section of the visit's template version is always answered, empty at version 0.
- **What a save replaced is kept**: the audit row holds `linkId:version` only (no clinical text in audit rows), and a replaced text goes to `visit_section_revision` whenever the new text does not simply continue it, so nothing a doctor wrote over is lost and typing does not write a row per save (OD-246).
- **`commandId` on opening and saving** (`clinical_command`, append-only, a hash of what was sent under a server key): a repeat answers the same, the id used for anything else is 409 `command_id_taken`.
- A save whose text is what the server holds is never a conflict. 409 `stale_visit` also carries `savedSections`, so the screen knows the new versions of the others.
- **An empty draft follows its appointment** when the appointment moved to another doctor, branch or type before returning to the room; a written draft stays its author's.
- Another doctor's visit is read-only (403 on a write); an appointment that is not the caller's, another branch and a chart hidden by "my patients only" answer 404. A doctor whose `clinical.notes.view` is switched off opens none.
- `clinical.visit_viewed` targets the chart (its read log lists it); `clinical.visit_opened` and `clinical.note_saved` target the visit.
- **OD-245:** a support session reads visits, marked, audited and without actions, as the approved contract says, though the owner role itself does not hold `clinical.notes.view`.
- The keys `clinical.intake.write`, `clinical.attachments.upload` and `clinical.setup.manage` are granted now; their routes come with A-07-03, A-07-08 and A-07-09. `hasVitals` on the queue card is false until A-07-03.

## Migrations (expand)
- `20261223011525_a07_visits` (generated): the four tables; also rebuilds the partial index of `audit_event` behind the chart's read log with the four clinical read events (`clinical.visit_viewed`, `chart_viewed`, `attachment_opened` beside `patient.chart_viewed`).
- `20261223011526_a07_visit_policies` (custom): RLS, grants (no DELETE; revisions and commands append-only) and the merged-chart guard on `visit`.
- `20261223012836_a07_clinical_channel` (generated): `realtime_outbox` takes the `clinical:` channel.
- Rollback: nothing else reads the tables; a contract migration drops them, restores the index predicate and the channel check.

## Evidence
- Slice tests: `apps/api/test/clinical/` (open, read, note, realtime token, merge, age), `test/telemetry/clinical-leak.test.ts`, `packages/clinical-templates/test/`; registries: route matrix, support matrix, table access, OpenAPI paths, permission catalogue, merge steps, isolation cases, privileges.
- The tests were written after the code in this slice, not before it; they found the missing `clinical:` channel in the outbox check and a repeated opening answered for another patient, both fixed.
- `verify` (2026-12-23, affected packages): all green (format, scripts, drift, typecheck, lint, tests).
- Reviewer and security-reviewer findings fixed: a save checks whose visit it is on the locked row; a stale answer writes a read row; every staff queue answer carries the visit (and the invoice), not only the board; the chart is locked before its visit, as a merge does; a chart merged meanwhile answers 404; a merge audits (`clinical.visit_moved`) and signals each moved visit; the command hash is keyed; the missing open, queue and leak-path tests. Deferred to the backlog: rebuilding a large `audit_event` index.
