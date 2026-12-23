# A-08-07 Printing rules, copies and «أوراق اليوم»

Status: Planned · Tier: T0 · Branch: `feat/A-08-07-prints-copies-and-reception-list` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 25, 26, 34–36 · Requirements: CLN-03, CLN-19, CLN-27 · Decisions: OD-245, OD-261

## Goal
Every print is recorded, a second one says «نسخة», and a receptionist with the print right prints today's papers without reaching the clinical record.

## Plan
1. Contracts — `clinical-prints` (print request and answer: page data, `copy`, `copyOf` time), `today-documents` (patient, doctor, kind, printed state; no content), document read for the chart, timeline kinds `prescription` and `report`.
2. Database — `document_print` (append-only: who, when, copy or original). FORCE RLS, isolation case.
3. API — the 10-minute rule for the same member; cancelled documents print only with «ملغاة»; reception reads only today and the active branch; `clinical.notes.view` for the chart; support reads but never prints; the timeline and medications card (A-07-05) gain documents; rate limits; one audit row per open and print.
4. Web — none (A-08-12, A-08-16).
5. Flutter — none.
6. End-to-end — none.

Tests written first: the copy rule with a fixed clock; reception's answer holds no clinical field and nothing of yesterday or another branch; permission matrix; support refused; «مرضاي فقط»; one audit row per act; leak test; isolation case.
Estimated hand-written lines: ~3,400.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): prints, the viewer, timeline, medications link, every «أوراق اليوم» row, `recovered`.
- Spec criteria added or amended: 43, 55, 56.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
The page a receptionist prints holds clinical content by nature; the list never does. The security review covers how the print page reaches the browser.
