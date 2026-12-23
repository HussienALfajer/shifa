# A-08-03 Prescription drafts, the allergy check, issue, cancel and replace

Status: Planned · Tier: T0 · Branch: `feat/A-08-03-prescriptions` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 5–16, 21, 30, 37–42, 45, 49, 50, 35, 36 · Requirements: CLN-16, CLN-17, CLN-18, CLN-12, CLN-20 · Decisions: OD-10, OD-260, OD-262, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Prescription drafts, the instruction line and the allergy check
**Goal.** The doctor writes a prescription draft in the visit from search, favourites, a saved template or the last prescription; it saves itself, and a drug that meets a recorded allergy warns by name and group, saying plainly what was not checked.

- Contracts — `clinical-prescriptions` (prescription, line, `safety` per line: `clear`, `match`, `related`, `unchecked` with its cause; templates); 409 `stale`; `allowed` keys `edit_prescription`, `issue_prescription`, `discard_prescription`.
- Database — `prescription`, `prescription_line` (dose NUMERIC, 1–15 lines), `prescription_template` and its lines (≤ 100 per doctor). FORCE RLS, isolation cases.
- API — one tested package function composes the Arabic instruction from the fields, shared by server, screen and print; the allergy matcher (name through ADR-0034's normaliser, group, our related-groups table) runs on every save and copy; acknowledgement with a reason kept with the line; copy sources mark archived and withdrawn drugs; the same drug twice warns.
- Web — none (A-08-06).

Tests written first: the instruction function over every frequency, timing and duration with Arabic number forms; table-driven name, group and related-group matches; free text and a missing group answer `unchecked`; limits; `stale` loses no line; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة» drafts, saves, acknowledgement, templates, `safety` in search.
- Spec criteria added or amended: 6 (amended), 38–42, 45.

Notes: Interactions and dose limits are out of scope and the API must not carry a field that suggests they were checked (criterion 16).

## Part 2: Issuing: number, lock, cancel, replace and current medications
**Goal.** The doctor issues a prescription before the visit is signed; it gets a number, never changes again, and is corrected only by cancelling, with or without a replacement.

- Contracts — `clinical-documents` (issue with `commandId`, `expectVersion`, signing choice, medication ticks; cancel with reason and what to do with the added medications; replace); 409 `document_issued`, `allergy_unacknowledged`, `draft_prescription`, `visit_signed`.
- Database — `clinical_document` (kind, number, state, frozen content, template and layout versions, signing choice, `replaces`), `document_counter` per clinic, kind and year; a guard trigger refuses any change to an issued row except its cancelling. FORCE RLS, isolation cases.
- API — issue in one transaction: the allergy check again on the chart as it is now, freeze, number, lock, history items; idempotent by `commandId`; two tabs get the same document; signing a visit (A-07-07) refuses while a draft exists; merge (A-03) moves documents and keeps the printed name and file number.
- Web — none (A-08-06).

Tests written first: issue before signing; every later write refused by the API and by the database guard; parallel numbering; an allergy added after drafting stops the issue; cancel and replace after signing; medications added once and ended on cancel; a merged chart; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): issue, preview, cancel, replace, last prescription, recent drugs, the signing gate; the merge preview gains `documents`.
- Spec criteria added or amended: 39, 42, 49, 50.

Notes: The frozen content holds everything print needs, so A-08-04 renders from it alone and never reads the chart.

## Size
Estimated hand-written lines: ~8,750. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
None yet.
