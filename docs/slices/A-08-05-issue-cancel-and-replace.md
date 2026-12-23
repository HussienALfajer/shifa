# A-08-05 Issuing: number, lock, cancel, replace and current medications

Status: Planned · Tier: T0 · Branch: `feat/A-08-05-issue-cancel-and-replace` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 9–12, 21 (numbering), 30 (the choice), 35–37 · Requirements: CLN-12, CLN-16, CLN-20 · Decisions: OD-260, OD-262

## Goal
The doctor issues a prescription before the visit is signed; it gets a number, never changes again, and is corrected only by cancelling, with or without a replacement.

## Plan
1. Contracts — `clinical-documents` (issue with `commandId`, `expectVersion`, signing choice, medication ticks; cancel with reason and what to do with the added medications; replace); 409 `document_issued`, `allergy_unacknowledged`, `draft_prescription`, `visit_signed`.
2. Database — `clinical_document` (kind, number, state, frozen content, template and layout versions, signing choice, `replaces`), `document_counter` per clinic, kind and year; a guard trigger refuses any change to an issued row except its cancelling. FORCE RLS, isolation cases.
3. API — issue in one transaction: the allergy check again on the chart as it is now, freeze, number, lock, history items; idempotent by `commandId`; two tabs get the same document; signing a visit (A-07-07) refuses while a draft exists; merge (A-03) moves documents and keeps the printed name and file number.
4. Web — none (A-08-12).
5. Flutter — none.
6. End-to-end — none.

Tests written first: issue before signing; every later write refused by the API and by the database guard; parallel numbering; an allergy added after drafting stops the issue; cancel and replace after signing; medications added once and ended on cancel; a merged chart; isolation cases.
Estimated hand-written lines: ~4,350.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): issue, preview, cancel, replace, last prescription, recent drugs, the signing gate; the merge preview gains `documents`.
- Spec criteria added or amended: 39, 42, 49, 50.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The frozen content holds everything print needs, so A-08-06 renders from it alone and never reads the chart.
