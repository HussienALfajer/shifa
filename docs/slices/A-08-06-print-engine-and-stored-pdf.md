# A-08-06 The print templates, the PDF service and the stored copy

Status: Planned · Tier: T0 · Branch: `feat/A-08-06-print-engine-and-stored-pdf` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 22–24, 27, 29, 32 · Requirements: CLN-19, CLN-22, PLT-38 · Decisions: ADR-0021, ADR-0034, ADR-0054, OD-20

## Goal
One template set gives the browser print and the server PDF; every issued document is kept as an encrypted PDF with its hash, and issuing still works while the PDF service is down.

## Plan
1. Contracts — `clinical-document-files` (stored copy state `ready`/`pending`, print page data).
2. Database — `document_pdf` (document, stored file, SHA-256, attempts); file purpose `document`. FORCE RLS, isolation case.
3. API — package `@shifa/print-templates` (HTML and CSS from frozen content, taken from spike S3: Vazirmatn, `@page`, «صفحة X من Y», escaping, isolated Latin): prescription A5 and A4, blank sheet, layout sample, pre-printed paper; Gotenberg pinned by digest in `infra/pdf` on the internal network with the allow list and basic auth; rendering after commit with retries from frozen content; server-made files sealed through `@shifa/storage`; no patient data in PDF metadata, file names or logs.
4. Web — A-06's A5 invoice and thermal receipts gain the logo and printed name (criterion 32).
5. Flutter — none.
6. End-to-end — none.

Tests written first: goldens at A5 and A4 (short, 15 lines, long Latin names, two pages, cancelled, pre-printed, blank); text checks; browser and PDF parity; hash stable after branding changes; issue with the service stopped; escaping in HTML and CSS; a blocked outside URL.
Estimated hand-written lines: ~4,350 (goldens counted apart).

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): page data, stored file, blank sheet, measuring sheet, `branding` in A-06's print answers; check A-06's built 58 mm receipt for overlapping long values.
- Spec criteria added or amended: 44, 50, 52.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Touches infrastructure and CI: run `pnpm verify:full`. If it grows, the logo on A-06's prints moves to A-08-15.
