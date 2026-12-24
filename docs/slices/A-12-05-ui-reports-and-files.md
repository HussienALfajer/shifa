# A-12-05 UI code 1: «التقارير», the report page and «ملفاتي»

Status: Planned · Tier: T0 (money and patient data on screen) · Branch: `feat/A-12-05-ui-reports-and-files` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 1–15, 23–30, 43, 44, 48, 51, 52, 55–57, 62 on screen · Requirements: BIL-36 to BIL-38 · Decisions: ADR-0046, ADR-0047, ADR-0055, OD-264
Needs: A-12-02 and A-12-03.

## Goal
The owner, the accountant, reception and the doctor open their reports, press any figure to see its rows, and take a file.

## Plan
**Part 1: components** in `@shifa/ui` from `A12SheetComponents`: ReportChart (one hue, issued outlined, collected filled, with its table), FigureTile, ReportTable; icons chart and download.
**Part 2: the pages.** The menu item with its tabs; the home with the attention strip; one report page for nine reports with filters kept, comparison, chart, table, rows drawer, every error state; the call log on a phone.
**Part 3: files.** The export dialog, too many rows, printing from the browser, «ملفاتي».

Journeys: month report → rows → Excel; reception logs a call.

Tests written first: component states with RTL and axe; the page shows the server's totals and adds nothing; filters stored hold ids only; each state of the contract; screenshots against the drawings.
Estimated hand-written lines: ~7,500 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) for these screens, checked against the built API before coding; the drawings named there.

## Stopped at
Not started.

## Notes for the next session
None.
