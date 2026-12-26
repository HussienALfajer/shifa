# A-12 screen-to-API contract

Status: Final for A-12-02 to A-12-06. Drawn in [A-12-01](../../slices/A-12-01-design-and-screen-contract.md) and approved by the owner 2026-12-24 · Date: 2026-12-24 · Owner: product owner
Companion of [spec A-12](A-12-reports-and-export.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-06's contract](../billing/A-06-screen-contract.md) hold unchanged: one row per screen and state, `Money` as `{ currency, minor }` with `minor` a string, rates and percentages as decimal strings, `commandId` on money writes, `expectVersion` on writes that depend on what was read, keys not Arabic text, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 5xx), which are not repeated here. What A-12 adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-12-01 slice file; "criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row: A-12-02 (reports), A-12-03 (statements, payouts, report files), A-12-04 (full export). A UI slice is named only for client behaviour.
- **URLs** carry ids, dates, currency codes and flags only, as in A-06. Names and phones appear only in response bodies.
- **One frame for nine reports.** `GET /reports/:key` answers every report in the shape `Report`, so there is one page, one table and one export. Keys: `revenue`, `receivables`, `installments`, `expenses`, `rounding`, `sessions`, `appointments`, `new_patients`, `follow_ups`.
- **The page never adds up money.** Totals, shares and conversions come from the server; the page formats them.
- **Online only**: everything here (spec, "Offline"). A report already open stays with `generatedAt` shown as its time.
- **`permissions[]`** in `GET /auth/session` gains the ten keys of the spec's table. Those the owner may switch appear as further rows of the existing team screen, with no new drawing (gap 15). `clinic.export` is not listed there.

### Shared shapes
- **`Filters`**: `period` (`today`, `month`, `last_month`, `custom`) or `from`, `to` (branch days, inclusive), `branchIds[]` (empty = all the reader's), `memberIds[]`, `currency` (reporting currency), `groupBy`, `basis` where the report has one. The server answers them resolved, so the page shows what was used and not what was asked.
- **`Figure`**: `key`, `value` (`Money`, count or decimal string), `own[]` (`Money` per original currency; criterion 4), `previous` (same type, or null), `changePct` (null when the previous is zero), `rowsKey` (what to open; null when the reader has no rows).
- **`Report`**: `key`, `filters`, `comparedTo` (`from`, `to`; null for `receivables`, gap 12), `coverage` (`branches`, `ofBranches`; criterion 6), `figures[]`, `series[]` (`label` or `day`, `values[]`), `columns[]` (`key`, `type` `text`/`money`/`count`/`percent`/`date`), `groups[]` (`key`, `label`, `values[]`, `rowsKey`), `unconverted[]` (`Money`, with `count`; criterion 3), `reconciliation` (`revenue` only; below), `rowCount`, `generatedAt`, `timeZone`, `allowed[]` (`export`, `call`).
- **`Reconciliation`** (criterion 9): `received`, `collected`, `creditAdded`, `creditUsed`, `creditRefunded`, `rounding` (with the exchange difference of refunds), `difference` (all `Money` in the reporting currency), `ok`.
- **`ReportRow`**: `id`, `at`, `cells[]` in the order of `columns`, `own` (`Money` or null), `link` (null, or `kind` `invoice`/`receipt`/`appointment`/`session`/`patient`/`expense`, `id`). `link` is null when the reader may not open it (gap 13).
- **`StatementHead`**: `memberId`, `name`, `active`, `month` (`2026-11`), `state` (`open`, `ready`, `approved`, `partly_paid`, `paid`, `carried`), `rule` (null = «لا قاعدة», or `CommissionRule`, the last in force in the month), `collected`, `share`, `paid`, `remaining` (`Money`, base), `blockedBy` (null, or the earlier month to approve first; gap 4), `version`, `allowed[]` (`approve`, `pay`, `reverse`, `show_live`).
- **`Statement`**: `StatementHead` with `ladder` (`collected`, `labCost`, `afterLab`, `pct`, `own`, `adjustments`, `carriedIn`, `total`, `carriedOut`), `rules[]` (when it changed in the month), `lines[]` (`receiptId`, `invoiceId`, `patientName`, `service`, `on`, `collected`, `labCost`, `pct`, `share`, `own` the original amount), `adjustments[]` (`month`, `causeKey` `refund`/`late_receipt`/`lab_cost`, `on`, `amount`), `payouts[]` (`Payout`), `checks` (improvement 4), `approval` (null, or `byName`, `at`), `liveForDoctor`, `lineCount`, `nextCursor`.
- **`Payout`**: `id`, `at`, `byName`, `source` (`drawer`, `outside`), `sessionId`, `amount` (`Money` paid), `rate`, `baseEquivalent`, `fraction` (closed by rounding; gap 7), `note`, `reverses`, `reversedBy`.
- **`ReportFile`**: `id`, `reportKey`, `format` (`xlsx`, `pdf`), `filters`, `state` (`preparing`, `ready`, `failed`, `expired`), `rows`, `bytes`, `createdAt`, `expiresAt`.
- **`ExportJob`**: `id`, `state` (`waiting`, `running`, `stopped`, `ready`, `failed`, `deleted`, `expired`), `startedBy`, `startedAt`, `withFiles`, `clinical`, `place` (when waiting), `step` (`tables`, `books`, `files`, `seal`), `progressPct`, `parts[]` (`n`, `name`, `bytes`, `sha256`, `downloadedAt`), `expiresAt`, `mine`, `allowed[]` (`download`, `delete`, `cancel`, `restart`).

### As built in A-12-02
What the shapes above became; the drawings are unchanged.
- A value (`figures[].value`, `series[].values[]`, `groups[].values[]`, `cells[]`) is a `ReportCell`: an object with one of `money`, `count`, `percent`, `text`, `code`, `date`, or none (an empty cell). A column's `type` gains `code` (a key the page words) and `rows` (its cells open their rows).
- `GET /reports/:key/rows` answers its own `columns[]`; a group opens with `<column key>:<group key>`.
- `branchIds` and `memberIds` travel in the query as ids joined by commas.
- `unconverted[]` names its `figure`; `series[]` always has `day`, with `seriesKeys[]` beside it; `attention[]` has `report` (the report that lists it) in place of `link`.
- `revenue` with doctors chosen has neither `received` nor `reconciliation`: money received belongs to receipts, not to a doctor's lines. `received` as a column exists only by branch, day and month.
- A receipt is shared among its allocations, and an invoice among its lines, by the running total of the weights, rounded: the shares add up exactly.
- The patients' `credit` stands in the clinic's base currency, beside the ages; it is everyone's only for a reader of every branch.
- A receipt taken offline belongs to the moment the desk took it, for its day and its rate. Its invoice, when it was issued offline too, stands on the day it was uploaded: its number and its base value are of that moment.
- Change in the receipt's own currency is valued at the receive rate, like its tenders, and earns no `rateGain`: an invoice paid whole collects what it issued.
- `unconverted[].count` counts amounts, not documents (an invoice's lines one by one).
- With «مرضاي فقط» on, a hidden chart has an empty name and phone in every report, as in the calendar.
- Days are 2000 to 2099 (400 otherwise). 429 `rate_limited`: past 120 reads by one member in a minute, or too many reports of over 92 days waiting. 503 `report_timeout`: ask for a shorter period.
- `appointments` has the figure `walkIns` (gap 9). A group or a line of `installments` carries `installment` (`id`, `phone`, `overdueDays`, `lastCall`).

### As built in A-12-03
What the shapes above became; the drawings are unchanged.
- **Statement**: `lines[]` are the month's own; a refund of an earlier month's collection is in `adjustments[]` from the start, so it is taken at the rule it was earned by. `adjustments[]` also carry `invoiceId`, `patientName`, `service`. `ladder.pct` is null with no rule, or with more than one in the month (then read `rules[]`).
- `version` counts the approval and every payment; it is `expectVersion` when paying. `checks` is null once approved. `GET …/:month?all=true` answers every line, for printing.
- `patientName` is null for a chart the reader may not see («مرضاي فقط»).
- **A support session** reads statements with `paid`, `remaining` and `payouts` null, and pays nothing.
- **Approve** also answers `already_approved` for a month behind an approved one that held nothing. `acceptNoRule` is needed when any line has no rule, not only when the whole month has none.
- **Pay**: the body has `amount` (the preview's `rounded`) and `rateId` (null for dollars); 409 `not_approved` before the approval; 400 `cash_unit` for an amount the notes cannot make. The preview's `amount` or `all: true`, never both.
- Every payout route needs `commissions.view` beside `commissions.pay` (403 `forbidden`), since each answers a statement. A drawer pays only while its member is a cashier there.
- `drawerHolds` is null, and `drawer_short` has no `holds`, for a payer who counts the drawer blind (no `billing.cash.approve`): «ادفع ما في الصندوق» is not offered then. An amount smaller than any note answers 400 `cash_unit`.
- **Reverse** of a payment made outside the drawer needs no open drawer.
- **Live switch** off removes the member's override; it is the same row as the team screen's.
- `reversedBy` and `reverses` are the ids of payments.
- **Report files**: `filters` in the ask are the report's own query. 429 `rate_limited` past five files of one member on their way. `rows` is what the file lists. `bytes` and `expiresAt` are null until it is ready; the 24 hours start then. An expired file's line stays one more day.
- 409 `pdf_unavailable` when the PDF service is not set up; when it is only away for a while the file is tried three times, then `failed`.
- The link answers 410 `expired` («اطلبه من جديد») also when its maker no longer has a role they asked with.
- The link answers the file `inline` like every file link; the page names it with the `download` attribute.
- **The Excel file** has what the page has: the figures, one sheet for each group and one for the rows, an amount beside its currency. The drawing's «الخدمة» and «الطبيب» on every row and the column of the previous period are only there where the report's own rows have them.
- The `revenue` and `expenses` reports gain `doctorPayouts`, beside the figures and never in them (without a rate: in `unconverted[]`); `rounding` gains the payouts' fractions; the sessions and the Z report gain `doctor_payout`; the home gains `unapproved`.

### As built in A-12-04
What the shapes above became; the drawings are unchanged.
- **`ExportJob`** also has `done` and `total` (of the step: tables, books or files), `readyAt`, `endedAt` and `endedBy`. `startedBy` and `endedBy` are `{ memberId, name }`. The part lines stay when their bytes are deleted.
- `current` is the export that waits, runs, stopped or is ready; `log[]` has the ready one too, and every one that came to an end.
- **The archive's password**: 12 to 99 keyboard signs (Latin letters, numbers, marks, spaces). Another sign answers 400 `reason: archive_password_letters`, because 7-Zip on Windows reads it as another one: the field says so, and the suggested password uses only such signs. One that is easy to guess (numbers alone, a repeat, a keyboard run, a best-known word) answers `reason: archive_password_easy`.
- **Start**: 409 `export_today` has `nextAllowedAt`. 503 `storage_unavailable` comes before the password and the code are looked at, so nothing is counted. The same `commandId` again answers the export it began.
- A stopped export needs its password again (`restart`), since the server never keeps it; `restart` also answers 409 `export_running`. It works for 24 hours after the start, since it asks for no fresh code: then 410 `expired`, `allowed[]` has no `restart`, and the page offers a new start. 403 `forbidden` when the archive holds clinical content its starter may read no more. Starting another one deletes the stopped one. The other owners are told of a restart too.
- **The link** also answers 409 `export_not_ready`, and 410 `deleted`. It is `GET /clinic/exports/content/:token`: bytes with `Range` (one range, 206) and `ETag`; the token serves its starter's own session alone, for 5 minutes. A download cut off asks for a new link and goes on from its byte.
- **The notice**: `GET /clinic/exports/notices` (`items[]`: `exportId`, `startedBy`, `startedAt`) for the other owners, and `POST /clinic/exports/:id/notice/dismiss` puts it away for the caller alone.
- **A suspended clinic**: `GET /auth/session` answers its owner `suspended` and `exportAllowed`; the export routes and the person's own session routes are the only ones that answer.
- **Parts** are plain pieces of one ZIP (`….zip.001`, `….zip.002`): 7-Zip and WinRAR open the first; Windows Explorer opens none of them, since the encryption is AES-256. One part is named `….zip.001` too.

### As built in A-12-05
Where the pages differ from the drawings, because the API has no such data (each in the backlog):
- Revenue: «المقبوض بعملاته» lists each currency in its own amount, without an equivalent beside it; the table has no column of the previous period; the doctors' payouts are one line under the figures.
- Expenses: no column for each currency, no grouping by currency and no count of expenses without a photo.
- Installments: the chips are the API's `basis` (due, overdue) and the tiles are the remaining and the count.
- Sessions: a difference nobody approved says «دون موافقة», without a warning: a small one needs no approval, and the report does not say which are waiting. The home's card shows the number of closings, not of those with a difference.
- Unbooked follow-ups: no phone beside the name; the patient's file is one press away.
- The home's card of the follow-ups shows `unbooked` (it was `attended`), as drawn.
- What needs attention opens its report over the days it was counted in: follow-ups from 14 days back to 3 ahead, drawers of the last 30 days, every branch and doctor.
- 403 with a branch chosen says that the report is closed in that branch and offers every branch.
- «ملفاتي»: no button to delete a file; a file leaves after 24 hours.
- The appointments also group by weekday and by how early they were booked, as the API offers.
- A chart draws at most twelve bars; the table under it has every group.

### As built in A-12-06
Where the pages differ from the drawings, because the API has no such data or a rule asks otherwise:
- Home: the card «كشوف الأطباء» shows how many statements wait, not the month's total.
- «كشفي» lists approved months only: the API does not tell a doctor of a month that waits for the owner, so the drawn row «ينتظر موافقة المالك» is absent. The doctor prints a month once it is approved.
- Staff read a statement whole (`all=true`); the doctor's own arrives by cursor, «أظهر الباقي».
- A payment is always the server's preview: the page shows the nearest amount the cash unit allows and sends nothing it worked out itself. The fraction stands on the payout's line.
- The progress of an export is read (`GET /clinic/exports/:id`) every 5 s for two minutes, then every 30 s for ten, then on «حدّث الحال» only (the contract said every 5 s while the page is open). The whole page is read again when it ends.
- An export that is ready since an earlier day keeps its card, and the form of the next one stands under it: the API allows one a day.
- A stopped or failed export and an expired one stay as a card for 24 hours, then only in the log.
- «كشفي» shows no date of the last payment in its list: `MyStatementHead` has none.
- On a tablet the lines' table puts «الحصة» first, so it is seen without scrolling.
- The title of a suspended clinic's page names it only when one of the person's clinics is suspended: the session names none.
- Parts are read in ranges of 2 MiB and kept in the page's memory until whole; another person's sign-in on that page drops them. The drawn promise that storage failures lengthen a part's life is absent.
- The suggested password is longer than drawn (six words and two numbers, over 62 bits): the archive's format fixes its key derivation at 1,000 rounds.
- While a part downloads the page says that the automatic sign-out stops it.
- Deleting an export the clinic of now does not have says so, never «حُذف».
- The page of a suspended clinic has «عيادات أخرى» when the person has another clinic, and says to contact Shifa, not to open «الفريق», when the clinical record is outside the export.

## Drawings
"Shifa Screens · Clinic web", page "Proposals", below the A-09 rows: `A12Home`, `A12Report`, `A12Files`, `A12Statements`, `A12MyStatement`, `A12Export` (each with `…Tablet` and `…Phone`), `A12Sheets` (statement and report on A4, the Excel file, the archive), `A12SheetComponents`.

## Contract

### «التقارير» (`A12Home`)
| Screen · state | Route (method, path) | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`owner`, `acc`, `desk`, `doc`, `support`, `fresh`, `none`) | `GET /reports` (new) | `branchIds[]`, `currency`, `month` (optional) | `month` (the last month until the 5th; gap 2), `cards[]` (`key`, `figure` or null, `series[]`), only reports the reader may open; `statements` (`waiting`, or null); empty `cards` → «لا تقارير لك» | | any of `reports.finance`, `reports.activity`, `billing.view` | A-12-02 |
| Attention strip (improvement 1) | the read above | | `attention[]` (`key` `overdue`/`unapproved`/`session_difference`/`unbooked`, `count`, `amount`, `link`) by the reader's rights | | each item by its report's right | A-12-02; `unapproved` A-12-03 |
| Offline, loading, error | none | | what was read, with its time | | | A-12-05 |

### Report page (`A12Report`)
| Screen · state | Route | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| `revenue` (`revDay`, `custom`) | `GET /reports/revenue` | `Filters`; `groupBy` `doctor`/`branch`/`service`/`day`/`month` | figures `issued`, `collected`, `discounts`, `voided`, `received`; a line links «حصص الأطباء المدفوعة» beside, never inside, the total (gap 8) | 400 `validation_failed` `reason: period_too_long` (366 days), `period_reversed` | `reports.finance` | A-12-02 |
| Comparison (gap 3) | every period report | | `comparedTo`; a whole month against the previous month, the current month against the same days of the previous one, a custom period against the same number of days before | | as the report | A-12-02 |
| Not reconciled (`mismatch`) | `GET /reports/revenue` | | `reconciliation.ok: false`, `difference` → the error card; figures stay visible; the server logs the report key and tenant id, no amount | | | A-12-02 |
| Not converted (`notConv`) | every money report | | `unconverted[]` → «غير محوّل» outside the total | | | A-12-02 |
| `receivables` (`desk`) | `GET /reports/receivables` | branches, doctors, currency | groups per patient and currency with four ages, `credit` apart; reception's answer holds no `figures` | | rows `billing.view`; totals `reports.finance` | A-12-02 |
| `installments` (`deskDebts`, phone) | `GET /reports/installments` | `Filters`, `basis` `due`/`overdue` | rows with `phone`, `overdueDays`, `lastCall` | | as above | A-12-02 |
| Call log (`call`; improvement 2) | `POST /reports/installments/:installmentId/calls` (new) | `commandId`, `result` `promised`/`no_answer`/`wrong_number`, `promisedOn` | the row's `lastCall` (`result`, `promisedOn`, `at`, `byName`) | 409 `installment_paid` → the row leaves the list; 400 `reason: promise_in_past` | `billing.charge` | A-12-02 |
| `expenses` | `GET /reports/expenses` | `Filters`; `groupBy` `category`/`branch`/`day` | rows with the photo's mark; the photo opens by A-06's `POST …/photo/link` | | `reports.finance` | A-12-02 |
| `rounding` | `GET /reports/rounding` | `Filters` | `rounding` per currency, `rateGain` with its lines; payout fractions join here (gap 7) | | `reports.finance` | A-12-02; payout fractions A-12-03 |
| `sessions` | `GET /reports/sessions` | `Filters` | one row per session and currency: expected, counted, difference, approver, `lateMovements`; opens A-06's Z report, which gains the line «حصة طبيب» (gap 16) | | `reports.finance` | A-12-02; the Z line A-12-03 |
| `appointments` (`docVisits`) | `GET /reports/appointments` | `Filters`; `groupBy` `doctor`/`branch`/`day`/`source` | figures `booked`, `seen`, `cancelled`, `noShow`, `noShowRate`; walk-ins counted apart (gap 9); `byWeekday[]`, `byLeadTime[]` (improvement 3) | a doctor is held to their own whatever `memberIds` says | `reports.activity` | A-12-02 |
| `new_patients`, `follow_ups` | `GET /reports/new_patients`, `GET /reports/follow_ups` | `Filters` | the shape above; no clinical field | | `reports.activity` | A-12-02 |
| Rows drawer (`rows`) | `GET /reports/:key/rows` (new) | `Filters`, `rowsKey`, `cursor` | `items[]` (`ReportRow`), `total` equal to the figure, `count`, `nextCursor` | 400 `reason: unknown_rows` | as the report | A-12-02 |
| Filters kept, «أعد الضبط» (improvement 8) | none | | the page keeps ids and keys only, per member, on the device | | | A-12-05 |
| `denied` | every route | | | 403 `forbidden` → «لا تملك صلاحية هذا التقرير» with the way back | | A-12-02 |
| `tooMany` | every route | | `groups` cut at 500 with `rowCount` → «اختر فترة أقصر»; 503 `report_timeout` past the time limit → the same card | | | A-12-02 |
| `empty` | every route | | zeros, empty `groups` → «لا بيانات» | | | A-12-02 |

### «تصدير» and «ملفاتي» (`A12Report` dialog, `A12Files`)
| Screen · state | Route | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Ask (`export`, `exported`) | `POST /reports/files` (new) | `commandId`, `reportKey`, `Filters`, `format` | 202 `ReportFile` (`preparing`) | 409 `too_many_rows` (`limit`, `rows`) → shorter period, or Excel for a PDF (`exportBig`); 409 `pdf_unavailable` → «اطبع من المتصفح» (`pdf`) | `reports.export` and the report's own right | A-12-03 |
| List (`list`, `empty`) | `GET /reports/files` (new) | | own files, newest first; expired ones stay as a line for a day | 503 `storage_unavailable` → `store`; reports go on | `reports.export` | A-12-03 |
| Download | `POST /reports/files/:id/link` (new) | | a 5-minute link | 404 (another member's); 410 `expired` → «اطلبه من جديد» | the member who made it | A-12-03 |
| Ask again after failure | the ask above | | a new file | | | A-12-03 |

### «كشوف الأطباء» (`A12Statements`)
| Screen · state | Route | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Month list (`list`, `listOct`, `listOpen`, `noDocs`) | `GET /commissions/statements` (new) | `month` | `items[]` (`StatementHead`), totals `share`, `paid`, `remaining`, `awaiting` (not yet approved), `months[]` | | `commissions.view` | A-12-03 |
| One statement (`ready`, `open`, `approved`, `partly`, `paid`, `negative`, `noRule`) | `GET /commissions/statements/:memberId/:month` (new) | `cursor` | `Statement` | 404 before the member joined | `commissions.view` | A-12-03 |
| Checks before approval (improvement 4) | the read above | | `checks`: `openSessions[]`, `missingLabCost[]` (`invoiceId`, `service`, `on`), `matchesReport` → ticks and links; they warn, they do not block | | `commissions.view` | A-12-03 |
| Approve (`approve`, `changed`, `order`) | `POST /commissions/statements/:memberId/:month/approve` (new) | `commandId`, `expectTotal` (`Money`), `acceptNoRule` (gap 5) | `Statement` (`approved`, or `carried` when negative) | 409 `total_changed` with the fresh statement → old and new figure in the dialog (gap 6); 409 `month_open`; 409 `earlier_month_open` (`month`) → link to it (gap 4); 409 `no_rule` without the tick; 409 `already_approved` with the fresh one | `commissions.approve` | A-12-03 |
| Pay, preview (`pay`, `payOut`, `short`, `noRate`) | `POST /commissions/statements/:memberId/:month/payouts/preview` (new) | `source`, `currency`, `amount` or `all` | `rate` (give), `rounded` to the cash unit, `baseEquivalent`, `fraction` (gap 7), `closes`, `drawerHolds` | 409 `no_rate_today` → link to the rates (gap 10); 409 `drawer_short` (`holds`) → «ادفع ما في الصندوق»; 409 `no_open_session` → outside, or open a drawer | `commissions.pay` | A-12-03 |
| Pay | `POST /commissions/statements/:memberId/:month/payouts` (new) | `commandId`, `expectVersion`, the preview's fields, `rateId`, `note` (needed outside the drawer) | `Statement`; from a drawer, one movement of the new kind `doctor_payout` | the preview's errors; 409 `above_remaining`; 409 `rate_changed` with the fresh preview; 409 `stale`; 403 `own_statement` (`self`; an owner may) | `commissions.pay` | A-12-03 |
| Reverse (`undo`, `undone`) | `POST /commissions/payouts/:id/reverse` (new) | `commandId`, `reason` | `Statement`; the money returns to the open drawer it is reversed in, or outside | 409 `already_reversed`; 409 `no_open_session`; 403 `own_statement` | `commissions.pay` | A-12-03 |
| Doctor sees the open month (gap 11) | `PUT /commissions/live/:memberId` (new) | `on` | `liveForDoctor`; audited; it sets `commissions.own_live` for the member, the same switch as the team screen's | | `commissions.approve` | A-12-03 |
| Print (`A12Sheets`) | the read of one statement, all lines | `all: true` | A4 in the browser, with the original amount per line | | `commissions.view` | A-12-06 |

### «كشفي» (`A12MyStatement`)
| Screen · state | Route | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Months (`months`, `none`) | `GET /commissions/mine` (new) | | approved months only, with `paid` and `remaining`; `live` (`share` or null when switched off) | | `commissions.own` | A-12-03 |
| One month (`one`, `adj`, `noRule`) | `GET /commissions/mine/:month` (new) | `cursor` | `Statement` without `checks`, `allowed` empty | 404 for a month not approved | `commissions.own` | A-12-03 |
| Open month (`live`) | the same route | | `Statement` in state `open`, marked «غير نهائي» | 404 when the switch is off | `commissions.own_live` | A-12-03 |

### «تصدير بيانات العيادة» (`A12Export`)
| Screen · state | Route | Request | Response → what it drives | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`start`, `noClin`, `noFiles`, `used`, `denied`, `support`) | `GET /clinic/exports` (new) | | `contents` (`clinical`, `hasFiles`), `estimate` (`withFiles`, `withoutFiles`: `bytes`, `parts`; improvement 6), `nextAllowedAt`, `current` (`ExportJob` or null), `log[]` (`ExportJob`) | 403 `forbidden` → its card; in a support session (known from `GET /auth/session`) the support card | `clinic.export` | A-12-04 |
| Start (`pass`, `weak`, `code`, `bad`) | `POST /clinic/exports` (new) | `commandId`, `withFiles`, `archivePassword`, `password`, `code` | 202 `ExportJob` (`waiting` or `running`); a notice to every owner (improvement 5) | 400 `reason: archive_password_short` (12), `archive_password_easy`; 401 `invalid_credentials`, `invalid_code` → at the field, counted by the sign-in locks (429); 403 `mfa_required`; 409 `export_running`, `export_today` (`nextAllowedAt`) | `clinic.export` | A-12-04 |
| Suggested password (improvement 7) | none | | made in the browser from its secure random source; never sent before the start | | | A-12-06 |
| Progress (`wait`, `run`) | `GET /clinic/exports/:id` (new) | | `state`, `place`, `step`, `progressPct`; read again every 5 s while the page is open | 410 `deleted` | `clinic.export` | A-12-04 |
| Stopped (`stop`) | `POST /clinic/exports/:id/restart` (new) | `archivePassword` | `running`, from the beginning; not counted towards the day | 409 `not_stopped`; 403 `not_starter` | the starter | A-12-04 |
| Ready (`ready`, `other`) | `POST /clinic/exports/:id/parts/:n/link` (new) | | a 5-minute link that accepts ranges; one audit row per part | 410 `expired`; 403 `not_starter` (gap 14) → another owner sees the log line and may delete; 403 `forbidden`: clinical content its starter may read no more | the starter | A-12-04 |
| Delete, cancel (`gone`) | `DELETE /clinic/exports/:id` (new) | | `deleted` | | any owner with `clinic.export` | A-12-04 |
| Failed (`fail`) | the read | | `failed` after three tries; «ابدأ من جديد» is the start; not counted towards the day | | | A-12-04 |
| Suspended clinic (`susp`, `suspReady`) | the routes above only | | `GET /auth/session` says `suspended` and `exportAllowed`; the shell shows this page alone | every other tenant route 403 `clinic_suspended` as today | an owner | A-12-04 |
| Storage away (`store`) | the start | | | 503 `storage_unavailable`; nothing counted | | A-12-04 |

## Found in the existing API
| Finding | What A-12 does | Owner |
|---|---|---|
| The suspension check closes every tenant route in one place (`apps/api/src/access/access.guard.ts`) | A route annotation opens the export routes alone for an owner; the route matrix proves that no other carries it | A-12-04 |
| `SessionMovementKind` has no payout | New kind `doctor_payout`, in the session totals, the expected cash and the Z report | A-12-03 |
| A negative allocation is allowed on any receipt; a cashier's own allocation writes no audit row (backlog) | Both closed before anything sums allocations | A-12-02 |
| Lab cost is set by `PUT /billing/invoices/:id/lines/:lineId/lab-cost` at any time | After approval the difference becomes a «تسوية»; the route itself does not change | A-12-03 |
| There is no inbox before A-09 | The notice of a started export is a strip in the other owners' shell until each dismisses it; when A-09 is merged it also goes to its inbox | A-12-04 |
| Nothing reads a doctor's follow-ups that were never booked | One read, shared with A-09's «متابعات لم تُحجز»; whichever is built first builds it | A-12-02 |
