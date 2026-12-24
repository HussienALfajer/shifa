# A-11b-03 What the clinic shows the patient (API)

Status: Planned · Tier: T0 (patient clinical data leaving the clinic, tenancy/RLS, migration, permissions) · Branch: `feat/A-11b-03-clinic-release` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
A-09-02 and A-11a-02 change the schema at the same time: read `main` before generating the migration and generate it again after a merge. `openedAt` and `account` answer null and `none` until A-11b-04, which also sends `paper_ready` and sets `appSince`: nothing is sent from here.
