# A-12-01 Design slice: every report, statement and export screen, and the screen-to-API contract

Status: Done (#329, 2026-12-24) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-12-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), section "Screens" (all of it), criteria 1–42 as seen on screen · Requirements: BIL-34, BIL-36 to BIL-38, PLT-46, PLT-49 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0053, ADR-0056, ADR-0062, OD-08, OD-09, OD-264, OD-273 to OD-275

First slice of A-12: nothing of A-12 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-12 screen in Play, keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written [screen-to-API contract](../specs/reporting/A-12-screen-contract.md) that A-12-02 to A-12-04 build and A-12-05 and A-12-06 draw from.

## Plan
One checkpoint, all screens together: the nine reports share one frame, and statements read the same money.
1. Research (ADR-0053), then every board with the Shifa Design System: real bundle components, `--shifa-*` tokens, RTL, light and dark, 1440 / 1024 / 390, synthetic names, every state in the state panel; then the `critic` agent.
2. Contract with the existing API these screens meet; gaps; improvements with source, lines and slice; missing components on their own sheet.
3. Re-estimate; the owner approves the count before A-12-02 starts.

Every figure on every board is computed from one synthetic clinic's month (invoices, receipts, allocations, sessions, rates), so a card, its rows and the statement agree and can be checked by hand.

Tests written first: none (no code). Proof: the owner's approval, the contract reviewed against the spec.
Estimated hand-written lines: ~700 in the repository.

## Stopped at
Done. The owner approved every screen on 2026-12-24 with all gap answers ف1–ف16, improvements 1–8 and six slices. They are criteria 1, 14, 21, 23 and 31 (amended) and 43–62 of the spec, the contract is final, and A-12-02 to A-12-06 have slice files. Next: A-12-02.

## What is drawn
Page "Proposals" of "Shifa Screens · Clinic web", below everything already there: `A12Home` «التقارير», `A12Report` (nine reports), `A12Files` «ملفاتي», `A12Statements` «كشوف الأطباء», `A12MyStatement` «كشفي», `A12Export` «تصدير بيانات العيادة» (tablet and phone beside each), `A12Sheets` (statement and report on A4, the Excel file, the archive), `A12SheetComponents`.

Spec gaps answered on the drawing (amber «ف»); approved, they are criteria 43–54 or amend the criterion named:

| # | Gap | Answer drawn | Touches |
|---|---|---|---|
| ف1 | Where the pages sit | One item «التقارير» in the menu with tabs: «التقارير», «كشوف الأطباء», «ملفاتي»; a doctor has «كشفي» | A-12-05 |
| ف2 | Which month the home shows in a month's first days | The last month until the 5th, then the current one | A-12-02 |
| ف3 | "Previous period of the same length" for a month | Whole month against the previous month; current month against the same days of the previous one; a custom period against as many days before | Amends criterion 1; A-12-02 |
| ف4 | A month skipped in approval | It stops the later one, with a link to it | Criterion 19; A-12-03 |
| ف5 | Approving a doctor with no rule | Only after ticking that the share is zero | Criterion 18; A-12-03 |
| ف6 | The total changed between reading and approving | The server refuses and shows both figures | Criterion 19; A-12-03 |
| ف7 | A remainder smaller than the smallest note | The payment is rounded to the note, the statement closes, the fraction goes to the rounding report; dollars are paid exactly | Amends criteria 14, 21; A-12-03 |
| ف8 | Doctors' payouts and expenses | Shown beside the expenses, not added to them | Criterion 13; A-12-02, A-12-03 |
| ف9 | Walk-ins in the no-show rate | Counted apart, outside the rate | Amends criterion 23; A-12-02 |
| ف10 | No rate today, or a drawer that holds less | No payment without a rate; with a short drawer, pay what it holds and the rest later | Criterion 21; A-12-03 |
| ف11 | Where a doctor's live figures are switched on | On the doctor's own statement page, off at first | Criterion 22; A-12-03 |
| ف12 | A period for «الذمم» | None: it is what is owed now, and the page says so | Criterion 11; A-12-02 |
| ف13 | A row the reader may not open | It is shown without a link | Criterion 5; A-12-02 |
| ف14 | Who downloads a full export | Only the owner who started it; the others see the log and may stop or delete it | Amends criterion 31; A-12-04 |
| ف15 | Where the new rights are switched | The existing team screen, as further rows; not drawn | Permissions; A-12-02, A-12-03 |
| ف16 | A payout in the drawer's close | Its own line «حصة طبيب» in the session and the Z report | Criterion 21; A-12-03 |

Improvements (blue numbers), all kept by the owner, criteria 55–62:

| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 1 | «يحتاج انتباهك» on the home: overdue installments, statements to approve, drawer differences, follow-ups nobody booked | Reports are read when something calls for it [RN-07 §9] | counts in the home's answer | ~50 | A-12-02, A-12-05 |
| 2 | A call log on an overdue installment: promised by a date, no answer, wrong number | [Collecting patient balances](https://www.mgma.com/data/data-stories/a-structured-approach-to-collecting-patient-a-r), [ageing report](https://opendental.com/manual/reportaging.html) | one table, one route | ~250 | A-12-02, A-12-05 |
| 3 | Attendance by weekday and by how early the booking was made | [No-shows and lead time](https://www.annfammed.org/content/annalsfm/23/4/294.full-text.pdf) | two groupings | ~60 | A-12-02, A-12-05 |
| 4 | Checks before approval: open drawers, lab work without a cost, agreement with the revenue report | [Changes after a settled period](https://jane.app/guide/reconciliation-date-reporting-invoice-changes-made-prior-to-a-certain-period) | fields in the statement | ~80 | A-12-03, A-12-06 |
| 5 | Every owner is told when a full export starts | The largest leak a clinic can have (spec) | a strip, later A-09's inbox | ~60 | A-12-04, A-12-06 |
| 6 | Expected size and parts before starting, with files and without | [Google Takeout](https://support.google.com/accounts/answer/3024190) says it by size of parts; a slow line in Syria | a count from the stored sizes | ~60 | A-12-04, A-12-06 |
| 7 | A strong archive password suggested, with a copy button | Claude's own: a lost password means a new export | none | ~30 | A-12-06 |
| 8 | The last filters are kept, with «أعد الضبط» | Claude's own | none | ~40 | A-12-05 |

The links rest on search summaries; the pages were not read in full.

**New components** on `A12SheetComponents` with every state: ReportChart, FigureTile, ReportTable; and two icons missing from the bundle: chart, download. The chart uses one brand hue, issued outlined and collected filled: green beside gold failed the check for colour-blind readers.

## Re-estimate
Few and large, as the owner asked for A-08 (OD-264); above the size budget of ADR-0032 and built and reviewed part by part. The owner approved the count on 2026-12-24.

| Slice | What it does | Tier | Lines |
|---|---|---|---|
| A-12-02 | API: the nine reports and their rows, conversion by the stored rate, reconciliation, call log, new rights, the two backlog items | T0 | ~7,500 |
| A-12-03 | API: doctor statements, approval, payouts and «كشفي»; Excel and PDF files and «ملفاتي» | T0 | ~8,000 |
| A-12-04 | API: the full export, the decision on every table, encryption, parts, restart, the suspended clinic | T0 | ~6,500 |
| A-12-05 | UI code 1: components, «التقارير», the report page, «ملفاتي» | T0 | ~7,500 |
| A-12-06 | UI code 2: «كشوف الأطباء», «كشفي», the printed statement, «تصدير بيانات العيادة» | T0 | ~7,000 |

02, 03 and 04 one after another (all change the schema); 05 can run beside 04; 06 after 04 and 05. Total ~37,200 lines with this slice.

## Evidence
- Owner's approval 2026-12-24 (decision card): all drawings, gap answers, improvements and the count
- Critic: one round, ten findings and small points, all fixed, among them: the statement did not show what remained after the lab cost; the printed statement lacked the original amount; the error states showed no real difference
- Local renders of every state of the six screens on desktop, and a selection on tablet, phone and dark, without page errors, unfilled holes or overflow. The canvas viewer itself could not be checked from the session

## Notes for the next session
The drawings live in the owner's account, not in the repository.
