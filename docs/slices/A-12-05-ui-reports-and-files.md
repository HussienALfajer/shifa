# A-12-05 UI code 1: «التقارير», the report page and «ملفاتي»

Status: Done (#341, 2026-12-24) · Tier: T0 (money and patient data on screen) · Branch: `feat/A-12-05-ui-reports-and-files` (a project thread uses its own)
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
Built (2026-12-24).

## Decisions
All by Claude (delegated); the differences from the drawings are in the contract, "As built in A-12-05".
- One page (`report/report-page.tsx`) serves the nine reports; what differs is the server's: columns, groups, figures. The page never adds, converts or compares; a missing total is not shown.
- The filters kept on the device are the period, two dates, ids and codes, each clinic and member apart. A support session keeps them in memory only.
- A figure opens its rows with exactly the filters it was counted with, so the total over the list is the server's own.
- The sessions are turned from one row for each currency into one line for each drawer in the browser; no amount is computed for it.
- Doctors to filter by come from `/patients/doctors` with `patients.manage`, else from the names already in the reports read. A doctor who sees only their own figures gets no doctor or branch filter.
- Printing from the browser uses the report paper of `@shifa/print-templates`, as the PDF does.
- The list of files looks again while one is being prepared, nine times and slower each time, then offers «حدّث القائمة»; nothing refreshes a page nobody looks at.
- The statements' tab, card and `unapproved` notice come with A-12-06.
- Tiles of a report have one width: two on a line up to the tablet, then three or four.

## Evidence
- Web: 91 page tests in six files (`packages/web-shell/test/a12-*`); the fixtures' totals are not the sums of their lines, so a page that added would fail. The whole `web-shell` suite: 2,313. `ui`: 488 node and 14 browser tests of the three components, 18 new screenshot baselines.
- API: one figure of the home changed (`unbooked`); `activity.test.ts` and `access.test.ts`, 36 of 36.
- End-to-end: `clinic-web-a12-reports.spec.ts`, 4 of 4 on the built API: one figure the same on the card, in the report and over its rows; row to receipt to invoice and back; the Excel file; reception logs a call on a phone and the owner reads it. axe clean in light and dark.
- `verify` step by step (one run needs more memory than the build machine has): script tests 627, typecheck, lint and tests of every affected package; the API's whole suite in CI.
- Screenshots of every page on desktop, phone and tablet, light and dark, compared with `A12Home`, `A12Report` and `A12Files`.

## Review
`reviewer`, `security-reviewer` and `critic` (2026-12-24). Fixed, with tests in `a12-review.test.tsx`:
- Blocking: a kept branch that the reader may no longer read closed every report on that device; an installment paid meanwhile stayed in the list; doctors' payouts were hidden in a period with no other money.
- The shortage and the excess of the drawers are amounts and were named as counts (the fixture was wrong too); attention opened other days than it counted; a payment made from a row left the report old; an unfinished period held the overdue list; a receipt without a link was called an invoice; the Z report was offered to whoever may not print it; a clinic in its first month was told that it has no data; "prepare again" named the wrong limit.
- Security: a print no longer opens after a sign-out while it was being laid out (reports; billing prints check once more before they are laid out); a support session is not offered an expense's photo; the pages start afresh for another clinic or member; a cut report says so on paper.
- Look: a missing amount is amber, «يستحق اليوم», no comparison with zero, the days of a file in their order, a larger way back.

Not changed: see the backlog.

## Notes for the next session
In [A-12-06](A-12-06-ui-statements-and-export.md).
