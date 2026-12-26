# A-06-07 Deposits, credit, installments, refunds, balance and commission rules

Status: Done (#269, 2026-12-13) · Tier: T0 · Branch: `feat/A-06-07-deposits-installments-refunds-commission` (a cloud session builds on its own `claude/…` branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 18–20, 29, 43–45, 53, 13 (void with payments), 31 and 47 (refund, deposit and part-payment print data), 33 (refund and plan edits audited) · Requirements: BIL-20 to BIL-22, BIL-32, BIL-35

## Goal
Reception takes a deposit on any invoice or with no invoice, applies the patient's credit to a later invoice, sets an installment plan that marks «متأخر» by date, and refunds to cash or credit within what the patient paid net of change; an invoice with payments is voided after its refund or credit step; the chart shows the patient's balance and movements; the owner sets each doctor's commission rule.

## Plan
Re-planned 2026-12-13 (OD-204 to OD-206) against the code A-06-06 built: one slice by the owner's choice, ~6,800 hand-written lines (above the ~4,000 budget, ADR-0032), built in five checkpoints, each committed green before the next. Schema and contract changes stay in this slice; A-06-08 starts after it merges.

1. **Contracts** (`packages/contracts/src/billing-credit.ts`, `billing-refunds.ts`, `billing-plans.ts`, `billing-patient-balance.ts`, `billing-commission.ts`; each under 400 lines):
   - `PaymentRequest` and `PaymentPreviewRequest`: `kind: deposit` with `invoiceIds[]` (one draft or issued invoice) or `patientId` and no invoice; `useCredit` (base minor amount, at most the patient's credit) as a tender line `credit` with no cash movement. `Receipt.lines[]` gains the `credit` tender (`direction: in`, `currency` the base, `nonCash`).
   - `Invoice.plan` (`Plan` as the contract: `id`, `downPayment` (`Money`, `paidReceiptId`), `installments[]` (`id`, `dueDate`, `amount`, `state` `paid`/`due`/`overdue`/`upcoming`, `overdueDays`, `paid`), `version`) replacing `InvoicePlanRef`; `Invoice.patientCredit` filled; `Invoice.payments[].kind` gains `deposit`, `refund`, `credit_applied`; `lockReason: deposit`.
   - `PlanRequest` (`expectVersion`, `downPayment`, `installments[]` (`dueDate`, `amount`)); `RefundPreviewRequest`, `RefundRequest` (`commandId`, `deviceTime`, `receiptId` or `invoiceId`, `reasonCode` (`not_provided`, `wrong_charge`, `patient_request`, `other`), `note`, `lines[]` (`currency`, `amount`), `to` (`cash`, `credit`)), `RefundPreview` (`cap` in base and per original currency, the lines at give rates, `drawerShort[]`); `PatientBalance` (`owes[]`, `credit` with `since`, `nextInstallment`, `approxTotalBase`, `openInvoices[]`, `hasInvoices`); `PatientMovements` (`items[]`, `nextCursor`); `CommissionRules` (`doctors[]` with `joinedAt`, `current`, `history[]`, `collectedSinceJoin[]`), `CommissionRuleRequest` (`memberId`, `pct`, `effectiveFrom`, `lab`, `labPct`).
   - `ReceiptPrint`: `title` `refund` and `deposit`, `reasonCode`, `nextInstallment`, `credit` filled; `InvoicePrint.plan` (`?plan=true`).
   - Errors: `refund_exceeds_paid` (with `cap`), `not_issued`, `paid_installment_locked`, `no_credit` (credit below `useCredit`); `validation_failed` reasons `plan_sum_mismatch` (with `difference`), `past_due_date`, `refund_currency`, `deposit_target` (a voided or paid invoice, or both an invoice and a patient), `pct_range`, `lab_pct_range`, `before_month_start`, `not_a_doctor`; Arabic messages in `packages/i18n`.
2. **Database** (`packages/db/src/schema/billing-credit.ts`, `billing-plans.ts`, `billing-commission.ts`; `/db-migration`, `/rls-policy`):
   - `patient_credit_entry` (append-only ledger in base minor units with the rate it was taken at: source `receipt_residue`, `deposit`, `deposit_excess` (OD-206), `refund_to_credit`, `applied`, `refunded`; receipt id; signed amount; patient, branch); A-06-06's `receipt.to_credit` rows are written into it by the payment transaction (and back-filled in the migration). The credit balance is the sum per patient, never negative (checked under a `FOR UPDATE` lock of the patient's entries).
   - `installment_plan` (invoice, version, down payment minor) and `installment` (plan, position, due date, amount minor, paid minor); a plan replaced by an edit keeps paid rows (an edit writes new unpaid rows and retires old ones; paid rows are never updated or deleted, by trigger).
   - `refund` data rides `receipt` (`kind: refund`, `reason_code`, `refunds_receipt_id`), `receipt_line` out lines at give rates, and negative `payment_allocation` rows (net of refunds for A-12); `cash_movement` kind `refund` per currency linked to the receipt.
   - `commission_rule` (member, pct NUMERIC, effective from date, lab mode `off`/`full`/`percent`, lab pct, author; append-only, one rule per member and date).
   - `invoice_guard()` revised: `paid_minor` may fall only by a refund receipt in the same transaction (session variable set by the refund path), the state moves back with it (`paid` → `partly_paid` → `issued`); a draft may hold a deposit (`paid_minor` on a draft, currency locked `deposit`); voiding with `paid_minor > 0` is refused (backlog A-06-06 security N3).
   - FORCE RLS with `current_tenant_id()` policies, classification entries, isolation cases, privilege pins; `BILLING_COMMAND_KINDS` gains `deposit` and `refund`.
3. **API** (`apps/api/src/modules/billing/deposits*.ts`, `credit*.ts`, `refunds*.ts`, `plans*.ts`, `patient-balance*.ts`, `commission*.ts`; `/add-endpoint` for each route, route matrix rows):
   - Deposit: `POST /billing/payments` with `kind: deposit` (`billing.charge`, own open session; A-06-06's session errors): on a draft it raises `paid_minor` and locks the currency (`deposit`); with no invoice it writes a `deposit` credit entry in base at today's receive rate; at issue a deposit above the total moves the excess to credit (OD-206).
   - Credit applied: `useCredit` in a payment, converted from base into the payment currency at today's receive rate (A-06-01 gap 17), no cash movement, a `credit_applied` entry; `Invoice.patientCredit` and the preview show it.
   - Refunds: `POST /billing/refunds/preview` and `POST /billing/refunds` (`billing.refund` in the invoice's branch, own open session for cash; credit refunds need no session): cap = what was paid net of change in base (gap 22), per original currency; default lines the original tender currencies; out lines at give rates rounded to cash units; to cash (`refund` movements, `drawerShort[]` with SYP offered, gap 24) or credit (gap 23); `paid_minor` lowered and the state moved back, the amount owed again (OD-205); negative allocations; a credit refund out of credit (credit only, no invoice); audited `billing.refund_issued` (ids and codes only); idempotent on `commandId`.
   - Void with payments: A-06-04b's void keeps `has_payments`; after a full refund or credit step `paid_minor` is 0 and the void goes through (gap 25); `reopenWithLines` unchanged.
   - Plans: `PUT /billing/invoices/:id/plan` (`billing.charge`, `expectVersion`): issued or partly paid only (409 `not_issued`), down payment + installments = balance (400 `plan_sum_mismatch` with `difference`), dates from today in the branch zone (`past_due_date`), paid rows locked (409 `paid_installment_locked`), audited `billing.plan_changed`; states by the branch day (`overdue` with `overdueDays`); a payment on a planned invoice fills the down payment, then the oldest installment; `GET /billing/invoices/:id/print?plan=true`.
   - `GET /billing/patients/:id/balance` and `…/movements?cursor=` (`billing.view` in a branch of the patient's invoices; doctor own patients, read only; support read): owes per currency with equivalents, credit, the next or overdue installment, `approxTotalBase`; movements newest first (invoice, receipt, deposit, refund, void, credit applied), keyset cursor; both read the merged charts (backlog A-06-06).
   - Commission: `GET /billing/commission-rules` and `POST /billing/commission-rules` (`billing.setup.manage`, support read): members holding a doctor role, `joinedAt` from the member row, `collectedSinceJoin[]` from allocations net of refunds for a doctor with no rule (gap 59), `effectiveFrom` not before the first day of the current month in the clinic's zone (a first rule from `joinedAt`), audited.
   - Receipt print: refund and deposit titles, `reasonCode`, `nextInstallment`, `credit`; the `billing.invoice` signal after each write.
4. **Web** — none (A-06-11a and A-06-11b; «عمولة الأطباء» A-06-10).
5. **Flutter** — none (the Dart client regenerates; fixtures get Dart decoders).
6. **End-to-end** — none (the installment journey is A-06-11b's).

### Checkpoints
1. **Contracts and schema** (~1,900): contracts and errors, the four migrations' tables with RLS, the credit ledger back-fill, `invoice_guard()` revision, append-only guards, classification, isolation cases, privileges; drift and OpenAPI regenerated; locked tests red.
2. **Deposits and credit** (~1,300): deposit on a draft and with no invoice, the excess at issue, credit applied in a payment, `patientCredit`, receipt residue to the ledger.
3. **Refunds and void** (~1,600): preview and refund with the cap, give rates, to cash or credit, drawer warning, state moved back, negative allocations, void with payments, print data.
4. **Installments** (~1,000): plan writes and checks, states by date, payment to the oldest installment, schedule print.
5. **Balance, movements and commission** (~1,000): the two patient reads with merged charts, commission routes, route matrix and contract tests for every row; reviewer and security reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): deposits with and without an invoice, credit; installment plans (`PUT /billing/invoices/:id/plan`, `plan_sum_mismatch`, `paid_installment_locked`, the schedule print); refunds (`POST /billing/refunds/preview` and `/refunds`, the cap net of change, to cash or credit); void with payments (refund or credit, then A-06-04b's void); «حساب المريض» (`GET /billing/patients/:id/balance`, `…/movements`); «عمولة الأطباء» (`GET/POST /billing/commission-rules`, `collectedSinceJoin`, `before_month_start`).
- Spec criteria added: 43 (gap 21), 44 (gaps 22–25), 45 (gaps 27–29), 53 (gaps 59–62; the lab cost per line comes from A-06-04b); improvements 13, 14, 15.
- Components: none.

## Plan decisions (2026-12-13)
- OD-204: one slice above the budget, five checkpoints.
- OD-205: a refund lowers what was paid and the amount is owed again; lines are corrected by void and replacement, no credit note.
- OD-206: a deposit above the issued total becomes patient credit at issue.
- Credit applied to a payment is converted from base at today's receive rate (A-06-01 gap 17, drawn and approved).
- Backlog taken in: the void guard at the database (A-06-06 security N3), receipts of merged charts for credit and balance (A-06-06).
- Left in the backlog: OD-199, OD-203, the allocation audit (A-12), the device header (A-06-08).
- The T0 second-session critique is waived for A-06 plans (owner, 2026-12-11).

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 18 | Deposit on a draft locks the currency (`lockReason: deposit`) and counts at issue; deposit with no invoice becomes credit in base with its rate; the excess over the issued total goes to credit (OD-206); credit applied in a payment at today's receive rate, no cash movement; `no_credit`; the credit ledger never negative under two concurrent payments |
| 19, 43 | Plan sums to the balance or 400 with `difference`; `past_due_date`; `not_issued` on a draft; edit keeps paid rows, 409 `paid_installment_locked`, 409 `stale`; `overdue` and `overdueDays` by the branch day (Azaz and Aleppo); a payment fills the down payment then the oldest installment; plan edit audited; the schedule print |
| 20, 44 | Cap net of change (the drawing's 10 USD and 770 SYP, 15.30 USD); 409 `refund_exceeds_paid` with `cap`; give rates and cash units; default original currencies; to credit; `drawerShort[]` with SYP offered; without `billing.refund` 403; another branch 404; state moved back and the amount owed (OD-205); negative allocations; audited with ids and codes only; replayed `commandId` |
| 13, 44 | Void with payments 409 `has_payments`; after the refund or credit step the void succeeds; the database refuses voiding with `paid_minor > 0`; refund and void rows are append-only |
| 45 | Balance card in every drawn state (owes, overdue, credit only, both, clear, never); movements newest first with a cursor; a doctor reads own patients only, read only; merged charts read both; support read |
| 29, 53 | Commission rules: `pct_range`, `lab_pct_range`, `before_month_start` (first rule from `joinedAt`), `not_a_doctor`; history; `collectedSinceJoin` from allocations net of refunds for a doctor with no rule; audited; denied without `billing.setup.manage` |
| 31, 47 (data) | Refund and deposit receipt print fields; part payment with `nextInstallment`; `credit` on the print |
| Isolation | `patient_credit_entry`, `installment_plan`, `installment`, `commission_rule` cross-tenant cases; route matrix rows for every new route |

Estimated hand-written lines: ~6,800 (budget ~4,000; above it by the owner's choice, OD-204). Re-estimated 2026-12-13 from A-06-06 (~5,400 planned; 12,000 lines changed with generated files).

## Stopped at
Built: five checkpoints committed, the reviewer's and security reviewer's blocking findings fixed; PR opened.

## Locked test changes
- `packages/db/test/credit-plan-guards.test.ts` (checkpoint 1, before its first commit): `receiptOf()` returns its `id` after the overrides so the type is a string (typecheck only; no assertion changed).
- `apps/api/test/billing/deposits.test.ts` (checkpoint 2): a USD tender's `rate` is `'1'`, not `'130'`: A-06-06's `ReceiptLine.rate` is the tender currency's own receive rate against the base (the SYP equivalent stays asserted as 65,000).
- `apps/api/test/billing/refunds.test.ts` (checkpoint 3): `goldenPaid()` returns the invoice as the payment left it; the void asserted `has_payments` with the pre-payment version, which the API answers `stale` first (the version check precedes it since A-06-04b).
- `apps/api/test/billing/patient-balance.test.ts` (checkpoint 5): the cursor test made 18 movements yet asserted a first page of 30 (`MOVEMENTS_PAGE`), which no code can meet; it now makes 32 receipts (34 movements: 30, then 4), every assertion kept.
- `apps/api/test/billing/payments.test.ts` (A-06-06, not locked): the test refusing `kind: deposit` now refuses `kind: refund`, deposits being this slice's.

## Build decisions
- Balance and movements reach (criterion 45): the branches where the chart has invoices, receipts or credit, or was registered (the whole clinic when none), and where the member holds `billing.view`; a doctor whose only role there is the doctor's counts a branch for own patients only. No branch answers 404. A merged chart answers 404 (read through the kept chart). Invoices and receipts are read in those branches; the credit is the chart group's whole balance (it is clinic-wide).
- Movements are gathered per patient and ordered in the API by (time, kind rank, id, kind) newest first; the cursor is that key (base64url). A patient's movements are few; a SQL keyset over a union is the change if one grows large. A receipt's amount is its cash in less cash out in the base currency (credit spent is its own `credit_applied` movement).
- `approxTotalBase` is null when nothing is owed or a currency owed has no rate today; never below zero.
- Commission dates use the clinic's zone as `Asia/Damascus` (no clinic-level zone exists; every branch is in Syria). `joinedAt` is the membership's creation day; `specialty` is null (no per-doctor specialty is kept). A first rule may start on `joinedAt`, a later one on the first day of the current month or after. `collectedSinceJoin` sums allocations (refunds negative) on invoices whose doctor is the member, from receipts since the day they joined, per invoice currency; only while no rule is in force.
- A merge moves the other chart's credit with a `merged_out` / `merged_in` pair per branch and base currency (`patient_credit_entry_patient_fk` merge step), so the ledger stays append-only.

## Evidence
- `pnpm verify` on the final tree (2026-12-13): format, instructions, lint-root, scripts-test (3 Docker suites left to `verify:full`), file-length, pub-get, drift and typecheck+lint+test all PASS (819 s; the API's db project ran in Docker here). Earlier runs on the way caught an unnamed exported schema, import order, the OpenAPI path order and the support matrix's sample ids, all fixed. CI's `verify (full)` is the merge gate.
- Isolation suite: part of the db package's tests in `verify` (cross-tenant cases for `patient_credit_entry`, `installment_plan`, `installment`, `commission_rule`), PASS.
- Screenshots / recordings: none (API slice)
- Reviewer findings fixed: B1 / security H1 (a refund out of credit took no credit lock: `refundPlan` now takes `lockCredit`, and `patient_credit_guard` takes the same advisory lock before its sum, so no writer can overspend), B2 / security M2 (the merge step summed credit per branch and failed when credit was gained in one branch and spent in another: now one pair per base currency), N7 (a `useCredit` too small for one minor unit of the invoice's currency answered 500: now 400 `credit_over_due`); `credit-races.test.ts` covers B1 and B2. The support matrix gained the balance and movements reads (support read, review N5 in part). Deferred to `docs/backlog.md` (From A-06-07): review N1–N6, security L3–L5.

## Notes for the next session
- Reuse A-06-06's `paymentPlan()`, `computePayment`, the session helpers, `billing_command` idempotency and the receipt print builder; A-06-05's expected balance for `drawerShort[]`.
