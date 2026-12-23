# A-08-09 «باقات الخطة»

Status: Planned · Tier: T0 · Branch: `feat/A-08-09-plan-bundles` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 17, 18, 36 · Requirements: CLN-23 · Decisions: ADR-0009

## Goal
A doctor saves diagnoses, prescription lines, advice and follow-up as one bundle, shares it with the clinic's doctors if they wish, and applies it to a draft visit with a tick per part.

## Plan
1. Contracts — `clinical-bundles` (bundle, list own and shared, copy, apply with parts, result per part).
2. Database — `plan_bundle` and its parts (≤ 100 per doctor, `shared`). FORCE RLS, isolation cases.
3. API — create from the current visit or from scratch; only the owner edits; apply in one transaction: append text, skip diagnoses already there, make prescription lines a draft with the allergy check, prefill the follow-up; a departed doctor's shared bundles stay usable and are marked.
4. Web — none (A-08-14).
5. Flutter — none.
6. End-to-end — none.

Tests written first: ownership and sharing; partial apply; append without overwriting; the section limit; rollback on any failure; a signed or another doctor's visit refused; isolation cases.
Estimated hand-written lines: ~2,950.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): bundles, preview, apply, undo.
- Spec criteria added or amended: 45, 46.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Uses the note, diagnosis and follow-up writes of A-07; it adds no second way to write a visit.
