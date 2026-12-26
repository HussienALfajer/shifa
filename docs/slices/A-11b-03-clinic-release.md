# A-11b-03 What the clinic shows the patient (API)

Status: Done (#346, 2026-12-25) · Tier: T0 (patient clinical data leaving the clinic, tenancy/RLS, migration, permissions) · Branch: `feat/A-11b-03-clinic-release` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 21–24, 53–56, 70 in the API · Requirements: PAT-25, CLN-20 · Decisions: ADR-0050, ADR-0062, ADR-0063, OD-276, OD-281
Needs merged work only (A-07, A-08); runs beside A-09.

## Goal
Each issued paper, summary and attachment knows whether the patient may see it, by the doctor's choice and the owner's settings, before any patient can ask.

## Plan
**Part 1: releases.** One row per document, summary or attachment with its versions; by itself at issue under the owner's kinds; `showInApp` on A-08's issue; show, hide, withdraw; papers before `appSince` hidden; one cancelled as `wrong_patient` withdrawn in the same transaction.
**Part 2: the summary.** The draft from the signed visit, send, edit, withdraw, the reminder after an addendum; the note's text in no answer.
**Part 3: settings.** Kinds, the default distance, self check-in (stored; used by 04), the new key `clinical.release`, `/settings/patient-app`.

New tables: clinic tables with FORCE RLS, classification with an export class (ADR-0062) and isolation cases.

Tests written first: every kind with its switch on and off and the tick both ways; a cancelled and a replaced document; withdrawn before and after opening; an unsigned visit refused; another doctor's visit refused; the draft holds nothing outside the three fields; two editors at once; a paper before the start; the permission matrix; isolation cases.
Estimated hand-written lines: ~4,500.

## From A-11b-01
Every row of the [contract](../specs/patient-app/A-11b-screen-contract.md) owned by A-11b-03, and its table of the existing API.

## Decided while building
- **`appSince` has no value yet.** It is an option of the app (`patientAppSince`), not a setting nor an environment key, and production leaves it unset until A-11b-04 names the day. Until then nothing appears by itself (`appDefault` is false), a doctor may still show a paper by hand, and `older` is empty. After it, the clinic's first day counts when it is later. Days are Damascus days.
- **`waiting_account` is an answer, not a state kept.** The row keeps `hidden`, `shown` or `withdrawn`; whether an account exists is read when asked, so linking a chart (A-11b-04) changes no release.
- **`by_itself` or `by_doctor`** says whether the doctor went against what the clinic's rule would do at issue. A tick equal to the default is `by_itself`.
- **The tick needs `clinical.release`;** a doctor without it issues as before and the owner's kinds decide. A command sent before this slice keeps its hash, so a retry across the deployment still answers.
- **A summary's words are in its versions only,** a withdrawn one too: never in audit data, logs, signals or an error. Sending the same words again makes no version; after an addendum it says that the doctor checked the summary (`checked_at`), and the reminder ends.
- **The draft's follow-up** is the booking made from the visit; when none stands, the one the doctor meant (A-09-03). The draft may be longer than a send takes: the doctor shortens it.
- **Cancelled for another reason:** the paper stays in the app, marked, beside its replacement. As `wrong_patient` it goes and can never be shown again; the database refuses it too.
- **An attachment is shown by a doctor who treats the patient.** Hiding it in the chart takes it from the patient in the same transaction; restoring it does not show it again.
- **Archived charts:** whatever the patient sees can still be taken back, a file too; nothing more is shown, sent or prepared (409 `patient_archived`).
- **A paper written outside a visit** is in no visit's answer, so `GET /clinical/documents/:id` carries its `release`, and it is shown and hidden from there.
- **A second press of issue with another tick** answers 409 `document_issued` and changes nothing.
- **Who reads the visit and not the chart** (an assistant here and a doctor in another branch, with «مرضاي فقط») sees the visit's own files and no older paper.
- **`file_hidden` and `not_signed`** are new codes; `visit_not_signed` keeps its meaning (an addendum).

## Migrations
- `20261224234246_a11_patient_releases` (expand, generated): `patient_release`, `patient_release_version`, `patient_app_setup`; four words more in `clinical_command`.
- `20261224234249_a11_patient_release_policies` (expand, custom): row security, grants, the guard that moves a release one version at a time and shows nothing cancelled as another patient's, hidden in the chart or of an unsigned visit; at the same version only `checked_at` changes.
- Rollback: as in the second file's header.
- **Export (ADR-0062):** the three tables leave with the clinic. `export-decisions.ts` says so, the two with patients' data among the clinical ones, and their Arabic words are in `exports/words-patient-app.ts`.

## Locked test changes
Earlier slices' lists gain what this slice adds: the permission catalogue and the doctor's grants, the team's switches, the route matrix, table access, the support matrix, the document's paths, and `appDefault` and `account` in the previews of the web shell's tests. No assertion was loosened.

## Evidence
- `reviewer`: 2 blocking (a paper outside a visit could not be reached; chart-wide parts read through one branch's roles), 3 should-fix (the reminder after the same words, archived charts, a leak test) and minor notes. `security-reviewer`: nothing high, 2 medium, 4 low, 4 notes. All fixed with tests, or written in the notes below.
- Tests: `apps/api/test/clinical/releases*.test.ts`, `patient-app-settings.test.ts`, `test/telemetry/release-leak.test.ts`; `packages/db/test/release-guards.test.ts` and the isolation cases.
- `pnpm verify` before the PR; CI's `verify (full)` on it.

## Stopped at
Built. No screen uses it yet (A-11b-06). Nothing is sent to anybody and nobody can open a paper before A-11b-04.

## Notes for the next session
- **A-11b-04** sets `patientAppSince`, answers `account`, `openedAt` and `earlierOpenedAt`, sends `paper_ready` when a release becomes visible, and reads `patient_release` for the patient by the state `shown` and the version now; its policy also tests the document's `cancel_reason` and the attachment's `hidden_at`, not the state alone (security review). `nearDefault` and `selfCheckIn` are stored and unused until then.
- **A-11b-06** draws from `GET /clinical/visits/:id/release`; the doctor sees each paper's `allowed`.
- A paper or a summary of a doctor who left the clinic, or lost the right, can be taken back by nobody ([backlog](../backlog/README.md)): settle it before `patientAppSince` is set.
