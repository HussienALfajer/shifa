# Spec A-12: reports, doctor statements and data export

Status: Approved by the owner 2026-12-24 (OD-273 to OD-275); drawings approved the same day, criteria 1, 14, 21, 23 and 31 amended and 43–62 added ([A-12-01](../../slices/A-12-01-design-and-screen-contract.md), [contract](A-12-screen-contract.md)) · Date: 2026-12-24 · Risk tier: T0 (money, patient data leaving the system, tenancy/RLS, permissions, audit, migrations) · Owner: product owner
Builds on [A-06](../billing/A-06-billing-three-currencies.md) (invoices, receipts, allocations, commission rules, cash sessions), [A-04](../scheduling/A-04-appointments.md), [A-05](../scheduling/A-05-queue-and-reception-day.md), [A-07](../clinical/A-07-visit-and-clinical-record.md), [A-08](../clinical/A-08-prescriptions-reports-printing.md) (PDF service, letterhead) and [A-01a](../platform/A-01a-clinic-owner-sign-in.md) (owners' MFA), all merged. Domain: [billing](../../domain/billing-multicurrency.md) §7–§8, [platform](../../domain/platform-and-configuration.md) §8. Decisions: ADR-0018, ADR-0021, ADR-0047, ADR-0053, ADR-0054, [ADR-0062](../../adr/0062-clinic-export-by-table-classification.md); OD-08, OD-09, OD-189, OD-273 to OD-275.

## Goal
At the end of a day or a month the owner sees what the clinic earned, what it took in, who still owes and how full the days were, in a currency they choose, with figures that never change afterwards because a rate moved. Each doctor's share is worked out from money received, approved, locked and paid. Every report leaves as an Arabic Excel or PDF file. The owner can take the clinic's whole record away, in a format anyone can read, without asking us.

Requirements: BIL-34, BIL-36 (all but the daily close, built in A-06), BIL-37, BIL-38; PLT-46 (export permission), PLT-49; scope Release 1 «Reports» and «full data export per clinic». Not here: BIL-39, BIL-40.

## User stories
- Owner → 1 December → «التقارير» → November by doctor: issued 8,400 USD, collected 7,150 USD, and the cash behind it in each currency → presses a figure → the receipts that make it.
- Accountant → «كشوف الأطباء» → November is prepared → the owner approves د. سامر's statement → 1,430 USD paid as pounds at today's give rate → prints it.
- Receptionist → «المستحقات» → installments overdue → calls three patients.
- Owner → «تصدير» → an Excel file, right to left, amounts as numbers → sends it to the accountant.
- Owner → leaving Shifa → «تصدير بيانات العيادة» → password, code → an hour later downloads the archive and opens «المرضى» in Excel.

## Acceptance criteria
All reports
1. A report has a period («اليوم», «هذا الشهر», «الشهر الماضي», or two dates up to 366 days apart), branches and doctors. Days are the branch's days. The figure is shown beside its previous period: a whole month against the month before, the current month against the same days of the month before, any other period against as many days before it.
2. The reporting currency is chosen on the page (default: the base currency; SYP where «عرض بالليرة السورية» is on). An amount is converted by the base equivalent stored with its transaction, then from the base at the clinic's receive rate in force at that transaction's moment. Today's rate is never used (BIL-37), so a past period reads the same tomorrow.
3. A currency with no rate at that moment is not guessed: the amount stays in its own currency under «غير محوّل», outside the total, and the page says so.
4. Amounts in their own currencies are always shown beside the converted total; cash is never netted across currencies.
5. Every figure opens the rows behind it, and their sum equals the figure. Rows open the invoice, receipt or appointment if the reader may see it.
6. A report shows only the reader's branches. With all branches it says how many it covers.
7. A year of a clinic with five doctors (45,000 visits) answers within 2 s; every query keeps the database's time limit (OD-243).

Money reports (owner, accountant)
8. **«الإيراد والتحصيل»** by doctor, branch, service, day or month. Issued («الإيراد») is invoices by issue date after discounts; an invoice voided counts as minus on the day it was voided. Collected («التحصيل») is receipt allocations by receipt date, minus refunds. Discounts and voids are shown apart.
9. The page reconciles: money received = collected on invoices + credit and deposits added − credit used − refunds of credit ± rounding and the exchange difference of refunds (A-06 criterion 20). A difference is shown as an error, never hidden.
10. A receipt's base value is shared among its allocations by what each is worth in the receipt's currency; the shares add up to it exactly.
11. **«الذمم»**: unpaid balances now, per patient and invoice currency, aged 0–30, 31–60, 61–90 and over 90 days from issue; a planned invoice ages each installment from its due date. The converted total uses each invoice's stored rate. Patients' credit is shown apart and never netted.
12. **«الأقساط»**: due in the period and overdue, with the phone for calling. Reception sees 11 and 12 for its branches, as it sees balances today, without clinic totals.
13. **«المصاريف»** by category, branch and currency, with rows and photos. Safe deposits are not expenses.
14. **«التقريب وفرق الصرف»**: rounding per currency, the fractions of doctors' payouts included (criterion 21); and what the gap between receive and give rates earned on change, at the rates stored on each line, or a rate's move between a payment and its refund, as the refund stored it (`exchange_base_minor`).
15. **«إغلاقات الصناديق»**: closes in the period per cashier and currency: expected, counted, difference, approver; late offline movements marked. Each opens its Z report.

Doctor statements (BIL-34; OD-08, OD-275)
16. A statement is one doctor, one calendar month, the whole clinic. It is worked out live until approved: each collection on the doctor's lines (criterion 10), minus its share of the lab cost by the rule's mode, times the percentage of the rule in force on the receipt's day.
17. The lab cost is taken in proportion to what was collected of the line, so a half-paid line bears half of it. A deduction never makes a line negative.
18. It lists patient, service, date, collected, deducted, percentage and share, in the base currency, with the original amount beside it. A doctor with no rule shows zero with «لا قاعدة».
19. The owner approves from the first day of the next month. Approval freezes the rows and totals; nothing changes them, not even the owner. Months are approved in order per doctor.
20. A refund, a late offline receipt or a lab cost entered after approval goes into the doctor's next open statement as «تسوية» naming the month it belongs to. A negative total is carried to the next month.
21. Payout: one or more payments until settled, each in one currency at that day's give rate, from the payer's open drawer (a new movement kind) or «من خارج الصندوق» with a note. A payout is undone only by a reversing one with a reason. Never more than what remains, except that the last payment is rounded to the currency's cash unit: the statement then closes and the fraction goes to criterion 14. Dollars are paid exactly.
22. A doctor sees their own approved statements and payouts, never another's. Their live figures of the open month appear only if the owner switches it on for them (OD-275).

Activity reports
23. **«المواعيد والحضور»** by doctor, branch, day and source: booked, seen, cancelled (with reason), no-show and its rate = no-show ÷ (seen + no-show). Patients seen without an appointment are counted apart, outside the rate.
24. **«المرضى الجدد»**: charts registered in the period; a merged chart counts once. Seen patients split into first visit and returning.
25. **«المتابعات»**: follow-ups booked from visits by result (attended, coming, missed, cancelled and not booked again), and those a doctor set that nobody booked. It shows patient, doctor and date, no clinical text. The unbooked rows come from the one read A-09's «متابعات لم تُحجز» also uses; whichever spec is built first builds it.
26. A doctor sees 23 to 25 for their own patients. No report holds a diagnosis, note or drug.

Report files (BIL-38)
27. «تصدير» makes Excel or PDF of exactly what is on the page: same period, filters, currency and rows. The request returns at once; the file is ready in «ملفاتي» and the page says so.
28. Excel: right to left; first sheet with clinic, period, filters, currency, author and time; amounts as numbers with their currency in its own column; real dates; text always stored as text, so a name starting with `=` is never a formula. Up to 50,000 rows; above it the page asks for a shorter period.
29. PDF: A4 on the clinic's letterhead through the A-08 path, page numbers, repeated headings, Western digits; up to 2,000 rows, otherwise it offers Excel. If the PDF service is away the browser prints the page.
30. Files are stored encrypted (ADR-0054), opened only by the member who made them through a 5-minute link, and deleted after 24 hours.

Full clinic export (PLT-49; ADR-0062; OD-273, OD-274)
31. An owner starts it from the clinic's settings with their password and a fresh TOTP code. One runs at a time per clinic, at most one a day. Only the owner who started it downloads it; every owner sees the list (who, when, contents, downloads) and may stop or delete it. A support session cannot start, see or download one.
32. The archive holds one UTF-8 CSV per exported table; Excel books for reading («المرضى», «المواعيد», «الزيارات», «الفواتير», «المقبوضات») with names instead of ids; an Arabic «اقرأني»; the data dictionary (tables, columns, codes, links); and a manifest with row counts and each file's SHA-256.
33. The owner chooses with or without the files themselves: attachments, issued documents, expense photos, logo, signatures (OD-273). Without them the archive holds their index.
34. Clinical content (notes, vitals, diagnoses, history, prescriptions, reports, clinical files) is included only if the owner holds `clinical.notes.view`; otherwise the page says it is left out and how the owner turns the key on for themselves. An export that holds it is downloaded only while its starter holds the key in some branch of the clinic, whatever branch the session is in, and in a suspended clinic too: once the right ends everywhere the parts are refused, and the page says what to do (built as recommended, waiting for the owner).
35. **Every table is decided.** Each entry of the table classification says `exported`, or `not exported` with a reason; and each column holding a secret, hash, wrapped key or idempotency value is named as left out. A new table, or a new column of those kinds, fails the check until it is decided. This covers what A-09 and A-11 add.
36. Never exported: passwords, sessions, TOTP secrets, tokens, keys, device and offline plumbing, other clinics, a person's data outside this clinic. The change history (audit) is exported with ids and codes.
37. All tables are read from one moment: a row's links are always in the archive. A chart changed during the export does not appear half old, half new.
38. The archive is encrypted with a password the owner types twice (12 characters or more), never stored; a lost password means a new export. It opens with 7-Zip or WinRAR; the page says so before starting.
39. It comes in parts of at most 200 MB, each downloaded on its own and resumed after a cut. Parts are deleted after 72 hours or by «حذف الآن».
40. If the server restarts it shows «توقّف» and begins again once the owner types the password. A failed step is tried three times, then «تعذّر التصدير» and what was written is removed; neither counts towards the one a day. Clinics keep working normally meanwhile; one export runs at a time on the platform, others wait with their place shown.
41. The owner of a suspended clinic can still sign in to the export page alone (OD-274): start, watch, download. Every other page stays closed.

Audit
42. Audited with ids and codes only: report exported (which, period, format, rows), statement approved, payout and reversal, live figures switched, full export started (contents), finished, each part downloaded, deleted. Opening «الذمم», «الأقساط» or patient rows writes no chart read, because no chart is opened.

From the drawings (A-12-01, approved 2026-12-24)
43. «التقارير» is one menu item with tabs «التقارير», «كشوف الأطباء», «ملفاتي»; a doctor has «كشفي». Each shows only to who may open it.
44. The home shows the last month until the 5th of a month, then the current one.
45. An earlier month not yet approved stops a later one, with a link to it.
46. A statement with no rule is approved at zero only after ticking that the share is zero.
47. If the total changed between reading and approving, the server refuses and the dialog shows the old and the new figure.
48. Doctors' payouts are shown beside «المصاريف», never added to them.
49. There is no payout without today's rate. When the drawer holds less, the page offers to pay what it holds and the rest later.
50. A doctor's live figures are switched on their statement page, off at first; it is the same right as in the team screen.
51. «الذمم» has no period: it is what is owed now, and the page says so.
52. A row the reader may not open is shown without a link.
53. The switchable new rights are further rows of the existing team screen.
54. A payout from a drawer is its own line, «حصة طبيب», in the session and its Z report.
55. The home lists what needs attention, by the reader's rights: overdue installments, statements to approve, drawer differences, follow-ups nobody booked.
56. An overdue installment keeps a log of calls: promised by a date, no answer, wrong number; with who and when. The rows show the last one.
57. «المواعيد والحضور» also groups attendance by weekday and by how early the booking was made.
58. Before approval the statement shows open drawers of the month, lab work without a cost, and whether it agrees with the revenue report. These warn; they do not block.
59. When a full export starts, every other owner is told in the clinic's shell, and in A-09's inbox once it exists.
60. Before starting, the page shows the expected size and number of parts, with the files and without.
61. The page can suggest a strong archive password, made in the browser, with a copy button.
62. A report's last filters are kept on the device per member (ids only), with «أعد الضبط».

## Edge cases
- A deposit on a draft or with no invoice is money received, not collected, until it is applied.
- Credit used on an invoice counts as collected that day, for that doctor.
- A doctor who left keeps their open and past statements; the last is approved and paid as usual.
- A rule changed in mid-month: each receipt uses the rule of its day.
- An offline receipt synced on the 2nd for the 30th belongs to the 30th; if that month is approved, criterion 20 applies.
- A lab cost changed after approval: only the difference is settled.
- A period crossing a clinic's first day, or empty: zeros with «لا بيانات», never an error.
- The storage service is away: «ملفاتي» says so; reports on screen go on.
- An owner loses the role while an export runs: it stops and is deleted.
- An export of a clinic with no files asks nothing about them.

## Offline
Reports, statements and exports need the connection and say so. A report left open stays readable with its time.

## Permissions
| Key | Allows | Default roles |
|---|---|---|
| `reports.finance` (new, sensitive) | criteria 8, 9, 13–15; totals of 11 and 12 | owner, accountant |
| `billing.view` (exists) | rows of 11 and 12 | owner, accountant, receptionist (a doctor: own patients) |
| `reports.activity` (new) | 23–25 | owner; doctor: own |
| `reports.export` (new, sensitive) | files of the reports the member sees | owner, accountant |
| `commissions.view` (new) | all statements | owner, accountant |
| `commissions.approve` (new) | approval | owner |
| `commissions.pay` (new, sensitive) | payouts | owner, accountant |
| `commissions.own` (new) | own approved statements | doctor |
| `commissions.own_live` (new, sensitive) | own open month | nobody (a switch per doctor) |
| `clinic.export` (new) | the full export | owner; never switchable, never in support |
A support session reads reports, not statements' payouts, files or exports. A member who is both doctor and accountant neither records nor reverses a payout to themselves, unless they are an owner.

## Money, abuse and privacy
Money is `bigint` minor units and NUMERIC rates; sums run in the database on integers and convert once per transaction. New tenant tables (statements, their rows, payouts, export jobs) carry `tenant_id` with FORCE RLS and isolation cases; statements' rows and payouts are append-only. Before A-12 sums allocations, two backlog items close: a negative allocation only on a refund, and an audit row (ids) for a cashier's own allocation. The full export is the largest leak a clinic can have, hence MFA, the password, the short life, the log every owner sees, and no route for support or super admin. File names carry no patient or clinic name. Never in logs, spans or errors: names, phones, amounts, the archive's password. Synthetic data only.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–6 | API tests: day edges in the branch's zone, conversion by the stored equivalent and the rate of that moment, a rate entered later changes nothing, no rate, branch scope; each figure equals its rows |
| 7 | One timed run on a synthetic year, recorded in the slice file; query plans use the new indexes |
| 8–10, 14 | A hand-computed sample month in three currencies (void, refund, deposit, credit, rounding, change); property test: criterion 9 balances and shares add up for random receipts |
| 11–13, 15 | API tests of ageing edges (30/31, 60/61, 90/91), installments, reception without totals, expenses, late movements |
| 16–22 | The sample month's statements by hand (rule change, lab modes, half-paid line, no rule); freeze refused at the database; settlement after approval; negative carried; payout above the remainder refused; a doctor asking for another's gets 404 |
| 23–26 | API tests on a synthetic month; merged chart; leak test: no clinical field in any answer |
| 27–30 | The file read back equals the page; `=1+1` stays text; row limits; PDF goldens; another member's file 404; gone after 24 h by a fake clock |
| 31, 34, 41 | API tests: no MFA, wrong code, second in a day, support refused, without the clinical key, suspended clinic reaches only these routes |
| 32, 33, 37 | An archive of the synthetic clinic is opened: row counts equal the database, every link resolves, hashes match, a write during the export stays out; opened once by hand in 7-Zip and Excel |
| 35, 36 | Architecture test: an unclassified table and an undecided secret column fail; the archive is searched for planted secrets and a second clinic's rows |
| 38–40 | Wrong password fails; resumed part; a killed process shows «توقّف» and begins again with the password; third failure cleans up; 72 h by a fake clock |
| 43–54 | API tests per rule: order of months, no rule, changed total (two sessions at once), fraction to the rounding report, short drawer, no rate; the Z report's line; screens against the drawings |
| 55–62 | API tests: counts by role, a call on a paid installment refused, groupings by hand, each check, the estimate against a made archive; the suggested password never leaves the browser before the start |
| 42 and tenancy | One audit row per event, no personal data; isolation cases; route permission matrix |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row by a contract test; UI code slices: screenshot against the approved drawing; Playwright journeys on the real backend (month report → rows → Excel; approve → pay; full export → download) |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark; desktop and 10-inch tablet, phone where named.
- **«التقارير»** (home, phone too): the reports the member may open, with this month's main figure on each; empty clinic, loading, error, read-only (support).
- **Report page** (one frame): period, branch, doctor, currency, comparison, chart, table, rows drawer, «تصدير»; states: loading, no data, some amounts not converted, not reconciled, too many rows, offline, denied. Drawn for: «الإيراد والتحصيل», «الذمم», «الأقساط» (phone too), «المصاريف», «التقريب وفرق الصرف», «إغلاقات الصناديق», «المواعيد والحضور», «المرضى الجدد», «المتابعات».
- **«كشوف الأطباء»**: list by month; statement (open, ready, approved, partly paid, paid, negative carried, no rule); approve and payout dialogs; print A4.
- **«كشفي»** (doctor, phone too): approved statements, the open month when allowed.
- **«ملفاتي»**: preparing, ready, failed, expired.
- **«تصدير بيانات العيادة»** (owner, in settings): what it holds, choice of files, password and code, waiting, running with progress, stopped by a restart, ready in parts, failed, expired, log; the same page for a suspended clinic.

## Dependencies
[ADR-0062](../../adr/0062-clinic-export-by-table-classification.md) sets how tables are decided and replaces ExcelJS in ADR-0021. Everything A-12 needs is merged; it waits for none of A-09, A-10 and A-11. Their new tables meet criterion 35 when they merge, whichever comes first.

## Out of scope
A double-entry ledger (BIL-39); past-date receivables; salaries and fixed monthly costs; commission by production or by service; reports built by the user; reports sent by e-mail or WhatsApp; cross-clinic figures for the super admin; importing an export back; one patient's file as an export (backlog); recurring exports.

## Open questions
None. OD-273 to OD-275 were answered by the owner on 2026-12-24 (every recommendation).

## Sources
[RN-07 §3, §9], [RN-09 §1–§9], [RN-16 §12]. Read 2026-12-24: npm and `npm audit` (ExcelJS 4.4.0 of 2023-10 is the last release, with a high advisory through `unzipper`; `write-excel-file` 4.1.23 is maintained and documents right-to-left sheets and streams); [ONC EHI export](https://www.healthit.gov/test-method/electronic-health-information-export), the model for a documented whole-record export (criterion 32), not a legal duty here.
