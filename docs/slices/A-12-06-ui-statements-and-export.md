# A-12-06 UI code 2: statements, «كشفي» and the full export

Status: Planned · Tier: T0 (money and patient data on screen) · Branch: `feat/A-12-06-ui-statements-and-export` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 16–22, 31–41, 43, 45–50, 53, 54, 58–61 on screen · Requirements: BIL-34, PLT-49 · Decisions: ADR-0046, ADR-0047, ADR-0055, OD-264, OD-273 to OD-275
Needs: A-12-04, and the components of A-12-05.

## Goal
The owner approves and pays doctors' shares, each doctor reads their own, and the owner takes the clinic's record from the settings.

## Plan
**Part 1: «كشوف الأطباء».** Months, the statement with its ladder and checks, approval, payment, reversal, the live switch, the printed A4 with the original amount.
**Part 2: «كشفي»** on phone and desktop; the line «حصة طبيب» in the drawer and the printed Z report; the new rights as rows of the team screen.
**Part 3: «تصدير بيانات العيادة».** Contents, files, password and code, progress, parts, stop, failure, log, the strip to other owners, the shell of a suspended clinic with this page alone.

Journeys: approve → pay; full export → download; a suspended clinic's owner downloads.

Tests written first: each state of the contract; a double press pays once; the suggested password comes from the browser's secure source and is in no request before the start, no log and no storage; a suspended session opens no other page; screenshots against the drawings.
Estimated hand-written lines: ~7,000 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) for these screens, checked against the built API before coding; the drawings named there.

## Stopped at
Not started.

## Notes for the next session
From A-12-05, all in `packages/web-shell/src/reporting/`:
- The home has two tabs («التقارير», «ملفاتي») in `home/`; add the statements' tab and card there, and the `unapproved` item of `attention[]`, which the page leaves out today.
- `files/` lists every report file of the member and takes a statement's file too; `report/export-dialog.tsx` asks for one.
- `FigureTiles`, `ReportTable` and `ReportChart` of `@shifa/ui`; `data.ts` holds the reads and their keys, `format.ts` words a `ReportCell`, `report/print.ts` prints from the browser.
- `doctorPayouts` is already shown beside the revenue and in the expenses.
- The fake API of the page tests: `test/a12-reporting-api.ts` and `test/a12-reporting-support.ts`.
