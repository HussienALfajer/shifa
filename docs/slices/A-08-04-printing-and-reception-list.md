# A-08-04 Print engine, stored PDF, prints and the reception list

Status: Done (#319, 2026-12-24) · Tier: T0 · Branch: `feat/A-08-04-printing-and-reception-list` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 22–27, 29, 32, 34–36, 43, 44, 50, 52, 55, 56 · Requirements: CLN-19, CLN-22, PLT-38, CLN-03, CLN-27 · Decisions: ADR-0058, ADR-0021, ADR-0034, ADR-0054, OD-20, OD-245, OD-261, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: The print templates, the PDF service and the stored copy
**Goal.** One template set gives the browser print and the server PDF; every issued document is kept as an encrypted PDF with its hash, and issuing still works while the PDF service is down.

- Contracts — `clinical-document-files` (stored copy state `ready`/`pending`, print page data).
- Database — `document_pdf` (document, stored file, SHA-256, attempts); file purpose `document`. FORCE RLS, isolation case.
- API — package `@shifa/print-templates` (HTML and CSS from frozen content, taken from spike S3: Vazirmatn, `@page`, «صفحة X من Y», escaping, isolated Latin): prescription A5 and A4, blank sheet, layout sample, pre-printed paper; Gotenberg pinned by digest in `infra/pdf` on the internal network with the allow list and basic auth; rendering after commit with retries from frozen content; server-made files sealed through `@shifa/storage`; no patient data in PDF metadata, file names or logs.
- Web — A-06's A5 invoice and thermal receipts gain the logo and printed name (criterion 32).

Tests written first: goldens at A5 and A4 (short, 15 lines, long Latin names, two pages, cancelled, pre-printed, blank); text checks; browser and PDF parity; hash stable after branding changes; issue with the service stopped; escaping in HTML and CSS; a blocked outside URL.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): page data, stored file, blank sheet, measuring sheet, `branding` in A-06's print answers; check A-06's built 58 mm receipt for overlapping long values.
- Spec criteria added or amended: 44, 50, 52.

Notes: Touches infrastructure and CI: run `pnpm verify:full`. If it grows, the logo on A-06's prints moves to A-08-08.

## Part 2: Printing rules, copies and «أوراق اليوم»
**Goal.** Every print is recorded, a second one says «نسخة», and a receptionist with the print right prints today's papers without reaching the clinical record.

- Contracts — `clinical-prints` (print request and answer: page data, `copy`, `copyOf` time), `today-documents` (patient, doctor, kind, printed state; no content), document read for the chart, timeline kinds `prescription` and `report`.
- Database — `document_print` (append-only: who, when, copy or original). FORCE RLS, isolation case.
- API — the 10-minute rule for the same member; cancelled documents print only with «ملغاة»; reception reads only today and the active branch; `clinical.notes.view` for the chart; support reads but never prints; the timeline and medications card (A-07-05) gain documents; rate limits; one audit row per open and print.
- Web — none (A-08-06, A-08-08).

Tests written first: the copy rule with a fixed clock; reception's answer holds no clinical field and nothing of yesterday or another branch; permission matrix; support refused; «مرضاي فقط»; one audit row per act; leak test; isolation case.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): prints, the viewer, timeline, medications link, every «أوراق اليوم» row, `recovered`.
- Spec criteria added or amended: 43, 55, 56.

Notes: The page a receptionist prints holds clinical content by nature; the list never does. The security review covers how the print page reaches the browser.

## Size
Estimated hand-written lines: ~7,750; built ~5,300. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Decided while building
[ADR-0058](../adr/0058-issued-documents-printed-and-kept-from-one-template.md) holds the engine. Contract differences are in the [contract](../specs/clinical/A-08-screen-contract.md)'s rows.
- **Database** (expand only): `20261224002504_a08_document_copies` (`document_pdf`, `document_print`, `clinical_document.recovered_at` and `recovered_by`, the file purpose `document`, the command kind `document_recover`) and `20261224002505_a08_document_copy_policies`. Rollback: the previous API ignores the new tables and columns; nothing to undo.
- **Copy rule.** The first print is the original; the same member prints another original until ten minutes after it; anyone else, or later, prints «نسخة». A cancelled document prints «ملغاة» only, and its record says so.
- **A repeated `commandId`** answers the same page and time for ten minutes and records nothing; if the document was cancelled meanwhile, the page says so. Later it is 409 `command_id_taken`, so no page without «نسخة» can be had again unrecorded.
- **Who prints.** With `clinical.documents.print`: through the chart, or a paper issued today in the active branch; «مرضاي فقط» narrows both for a doctor, and the list, as it narrows the queue (OD-261 is about reception, who is never limited). A doctor prints their own documents, and their own blank sheet, without the key. Support never prints, downloads or lists.
- **«اليوم»** is the branch's day, in its time zone. The list reads the printed name and file number frozen with the document, never the chart, and searches by any part of the name's words or the whole file number.
- **The stored file's opening** writes the audit row of an opening, with `part: file`, before the file is read: one that then fails (503) is counted too. A copy that is not ready writes none.
- **A paper cancelled after printing** stays first in the list until someone says it was taken back; the realtime signal `clinical.documents` tells the branch's screens on issue, cancel, print and recovery, with no id of a patient or document.
- **On a screen** the signature and the stamp are small and on white; full size comes only with a recorded print.
- **A receipt never waits for the logo:** without it after two seconds, or while files are down, it prints the name alone.
- **At 58 mm** a value that does not fit beside its label goes under it.

## Stopped at
Built (2026-12-24). No screen shows the new routes yet: A-08-06 (prescription, viewer, timeline) and A-08-08 (reception).

## Evidence
- `verify` (full): build, boot, drift, Storybook, screenshots and every browser journey pass locally (2026-12-24); the packages' tests found missing response fixtures and formatting, fixed; the whole gate runs again in CI on the pull request.
- Isolation suite: passes, with a case for `document_pdf` and `document_print`.
- Trial with the real services (2026-12-24): issue, copy kept by Gotenberg 8.40.0 through Garage, downloaded, cancelled, downloaded again with «ملغاة»; both PDFs looked at.
- Screenshots: goldens of every sheet in `packages/print-templates/test/goldens`; the receipt's three baselines (58 mm, with the logo, both).
- `reviewer` and `security-reviewer` (2026-12-24): no path between clinics, no injection, no leak in logs. Fixed, each with a test unless said:
  - Blocking: a doctor limited to «مرضاي فقط» saw and printed colleagues' papers of today.
  - A page could be printed before the font file of ş and ğ had come, and then lost its bold text.
  - A copy asked for in the moment a run ended had no timer (no test: a window of milliseconds).
  - The viewer sent a signature good enough to print another paper with; a repeated `commandId` answered an unmarked original for ever.
  - No limit on reading documents, previews, the list and blank sheets; a doctor without the key had colleagues' blank sheets.
  - ℞ stayed on a page without drugs, and a page that failed to lay out said it was ready (no test); the PDF's size was checked after it was read (no test).
  - The log did not say why a copy failed; an error logged under a name other than `err` was not described.
  - Tests added: two processes and an expired lease, the branch's day in another zone, cancelling while printing, nothing of the service's own files on a page.
  - Not changed: a unique key on `document_pdf.file_id`; the file is made for its row in the same transaction and the guard lets it be named once.

## Notes for the next session
- A-08-05: a report is one more page kind in `@shifa/print-templates` (`document.ts` chooses by `kind`; goldens per case) and prints, copies and lists through the same routes. A document without a visit is reached through its branch.
- A-08-06: print with `documentHtml(page, images, …)` in the print page of `packages/web-shell/src/print`; `GET /clinical/documents/:id` answers `images` for the viewer. The timeline draws nothing for `kind: document` yet, and its month heading would stand alone.
- A-08-08: the measuring sheet and the layout sample are in the package (`sheets.ts`, `sample.ts`); the blank sheet's route answers what they need.
- A clinic's logo picture is read once and kept in the API's memory by its file id, 200 clinics at most.
