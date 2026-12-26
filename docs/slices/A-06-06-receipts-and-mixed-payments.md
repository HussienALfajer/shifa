# A-06-06 Receipts, mixed payments, change, rounding and allocation

Status: Done (#267, 2026-12-13) · Tier: T0 · Branch: `feat/A-06-06-receipts-and-mixed-payments` (a cloud session builds on its own `claude/…` branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 15–17, 21, 30, 39–41, 47 (receipt print data), 8 (override applied to a payment), 33 (override audited) · Requirements: BIL-18, BIL-19, BIL-23, BIL-29, BIL-32, BIL-33

## Goal
Reception takes cash in any mix of SYP, TRY and USD on one receipt, for one invoice or several (oldest first), with change in the chosen currencies, one rounding line or credit, a non-cash transfer line, and each invoice's balance and state updated; the receipt's print data is ready for A-06-12.

## Plan
Re-planned 2026-12-13 (OD-200 to OD-202): one slice by the owner's choice, ~5,400 hand-written lines (above the ~4,000 budget, ADR-0032), built in four checkpoints, each committed green before the next. Schema and contract changes stay in this slice; A-06-07 starts after it merges.

1. **Contracts** (`packages/contracts/src/billing-receipts.ts`, `billing-receipt-routes.ts`; split under 400 lines):
   - `Receipt` as the contract defines it: `id`, `number`, `provisionalNumber` (null until A-06-08), `kind` (`payment` here; `deposit` and `refund` named for A-06-07), `invoiceIds[]`, `sessionId`, `cashierName`, `at`, `lines[]` (`direction`, `currency`, `amount`, `rateId` or `override` (`rate`, `reasonCode`), `rate`, `rateKind`, `invoiceEquivalent`, `baseEquivalent`, `how` on change lines, `nonCash`, `reference`), `rounding`, `toCredit`, `allocations[]` (`invoiceId`, `lineId`, `amount` in that invoice's currency), `offline` (false here), `copy`.
   - `PaymentPreviewRequest` (`invoiceIds[]`, `tenders[]` (`currency`, `amount`, `override`, `nonCash`, `reference`), `changeCurrencies[]`, `residue`), `PaymentPreview` (the lines, `rounding`, `toCredit`, `remainderIn[]`, `drawerShort[]` currency codes only, `ratesSeen[]`); `PaymentRequest` adds `commandId`, `deviceTime`, `kind`, `ratesSeen[]`, `allocation` (optional: `invoiceId`, `lineId`, `amount`); `PaymentResult` (`receipt`, `invoices[]`); `ReceiptPrint` (every print field of the contract's receipt row; `remaining`, `nextInstallment` null until A-06-07, `credit` null until A-06-07).
   - Errors: `no_open_session`, `session_awaiting_approval`, `session_past_day`, `invoice_not_payable` (`invoiceId`, `state`), `overpaid_choose`, `rates_changed` (with the fresh `RatesNow`), `no_rate_today` (`currency`); `validation_failed` reasons `override_out_of_bound` (`maxPct`), `transfer_currency` (non-cash only in SYP), `transfer_reference`, `allocation_sum`, `allocation_line`, `invoice_patient` (invoices of different patients), `invoice_branch`, `duplicate_invoice`; Arabic messages in `packages/i18n` for every new code.
   - `Invoice.payments[]` filled (`receiptId`, `number`, `at`, `amount`, `kind`), `currencyLocked` with `lockReason: payment` after the first receipt.
2. **Database** (`packages/db/src/schema/billing-receipts.ts`; `/db-migration`, `/rls-policy`):
   - `receipt` (tenant, branch, session, patient, cashier member, kind, yearly number from a counter per clinic (as the invoice numbers), payment currency (OD-201), rounding minor and base equivalent, to-credit base minor, `command_id` unique per tenant, created at); `receipt_line` (direction, currency, amount minor, rate row id or override rate and reason, rate kind, rate as NUMERIC, invoice and base equivalents, how, non-cash, reference); `receipt_invoice` (the invoices it paid, in order); `payment_allocation` (receipt, invoice, invoice line, amount minor in the invoice's currency).
   - All append-only (INSERT and SELECT grants only; a trigger refuses UPDATE and DELETE, as for rates and movements); `bigint` minor units, NUMERIC rates; checks: one rounding line at most, amounts positive, `override` and `rate_id` exclusive.
   - `cash_movement.receipt_id` gains its foreign key; `invoice.paid_minor`, `state` and `currency_lock` are moved only by the payment transaction (the invoice guard allows `paid_minor` to rise and `state` to go `issued` → `partly_paid` → `paid`).
   - FORCE RLS with `current_tenant_id()` policies, classification entries, isolation cases, privilege pins; `BILLING_COMMAND_KINDS` gains `payment`.
3. **API** (`apps/api/src/modules/billing/payments*.ts`, `receipts*.ts`; `/add-endpoint` for each route, route matrix rows):
   - One `paymentPlan()` shared by preview and pay: loads the invoices (issued or partly paid, one patient, one branch, the member's branch; doctor own-patients limit), orders them oldest first, takes the oldest invoice's currency as the payment currency and converts the other balances into it at receive rates (OD-201), runs `computePayment` from `@shifa/money`, then allocates the amount applied oldest first across invoices and, within an invoice, by line position on each line's net due (its total less its share of the invoice discount, largest remainder), each amount in that invoice's currency; a cashier's `allocation` replaces the order when it sums to the amount applied and names lines of the paid invoices.
   - No rate today (OD-202): the invoice's snapshot rate gives the base equivalent; `remainderIn` lists only currencies with a rate today; a tender in another currency is 409 `no_rate_today`.
   - `POST /billing/payments/preview` (`billing.charge`, own open session): the server's lines and `drawerShort[]` from A-06-05's expected balance per currency (codes only, never amounts; never blocks).
   - `POST /billing/payments` in one transaction: own session open on its branch day (409 `no_open_session`, `session_awaiting_approval`, `session_past_day` from A-06-05's helpers); `ratesSeen[]` against the current rate ids (409 `rates_changed` with the fresh `RatesNow`); override checked for `billing.rates.override` in the invoice's branch, then A-06-03's bound (backlog item from A-06-03), audited `billing.rate_override_applied` with both rates (ids and codes only); SYP transfer as a non-cash line with a reference, no rounding, a `sale` movement flagged `non_cash`; one `sale` cash movement per currency net of change, linked to the receipt; invoices locked `FOR UPDATE` in id order so two payments on one invoice serialise; `paid_minor` and state updated, `currency_lock` set; `overpaid_choose` when the tenders exceed every open balance and no residue choice was sent; idempotent on `commandId` (a replay returns the first answer).
   - Residue to credit: stored on the receipt (`to_credit`, base minor, at today's receive rate); the patient's credit balance and its use are A-06-07's, read from these rows.
   - Wiring: `Invoice.payments[]`; the session's `receiptCount` and `roundingTotal` (A-06-05 returns zero today) and the Z report's; a zero-total invoice is marked paid at issue (backlog, A-06-04b review N8).
   - `GET /billing/receipts/:id` and `GET /billing/receipts/:id/print?width=` (`58`, `80`, `a5`; `copy` set on any second print and stored; `billing.view` in the receipt's branch, doctor own-patients limit; support read only).
   - The `billing.invoice` signal after commit for each paid invoice (as A-06-04b).
4. **Web** — none (A-06-11a).
5. **Flutter** — none (the Dart client regenerates).
6. **End-to-end** — none (the payment journey is A-06-11a's).

### Checkpoints
1. **Contracts and schema** (~1,600): contracts and errors, migrations with RLS, append-only guards, the invoice guard change, classification, isolation cases, privileges; drift and OpenAPI regenerated; locked tests red.
2. **One invoice** (~1,500): `paymentPlan()` for one invoice, preview with `drawerShort[]`, pay with change, rounding or credit, movements, allocation to lines, idempotency, invoice state and lock, session states, concurrency.
3. **Rates, override, transfer, several invoices** (~1,300): `rates_changed`, no rate today (OD-202), override with its permission and audit, transfer, several invoices in the oldest invoice's currency (OD-201), the cashier's allocation.
4. **Reads and wiring** (~1,000): receipt read and print data, `payments[]`, `receiptCount` and `roundingTotal`, zero-total paid at issue, route matrix and contract tests for every row; reviewer and security reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الدفع» (`POST /billing/payments/preview` with `drawerShort`, `POST /billing/payments` with several invoices oldest first, `ratesSeen` and 409 `rates_changed`, residue to rounding or credit, transfer with reference, override applied), the receipt print data (`GET /billing/receipts/:id/print`), «دفع الكل، الأقدم أولًا».
- Spec criteria added: 39 (gaps 14–17), 40 (gap 18), 41 (gaps 19, 20), 47 (receipt print; gaps 34–36); improvements 8 and 10 are on screen (A-06-11a) over this slice's answers.
- Components: none.

## Plan decisions (2026-12-13)
- OD-200: one slice above the budget, four checkpoints.
- OD-201: several invoices in different currencies are paid in the oldest invoice's currency; each invoice's allocation is recorded in its own currency.
- OD-202: with no rate today, the invoice's snapshot rate gives the base equivalent; «المتبقي» only in currencies with a rate today.
- Credit is written on the receipt; the balance, its use and its movements are A-06-07's (so no credit table here).
- Deposits (`kind: deposit`) and refunds stay A-06-07's; this slice refuses `kind` other than `payment` with 400.
- The device header and the merged command id space stay A-06-08's (backlog, OD-180).
- The T0 second-session critique is waived for A-06 plans (owner, 2026-12-11).

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 15 | A receipt in the own open session holds tender, change and at most one rounding line, each with currency, amount, rate row or override, invoice and base equivalents; receipt rows cannot be updated or deleted (privileges and trigger) |
| 16, 39 | Golden test of the domain example and the spec's 400 USD story through the API; property test (tenders − change − rounding = applied; applied + remainder = due; no drift) over random tenders; under-payment leaves `partly_paid` with `remainderIn`; «دولار والكسر بالليرة»; residue to credit in base at today's receive rate; no rate today: the invoice currency taken at the snapshot rate, another currency 409 `no_rate_today` |
| 17 | `drawerShort[]` names a currency the expected balance cannot cover, without amounts, and never blocks the payment |
| 21, 40 | SYP transfer with a reference: non-cash line, no rounding, outside the drawer's cash, in the session's `nonCash`; transfer in TRY or without a reference 400 |
| 30 | Allocation oldest first across invoices and by line within an invoice, net of the invoice discount, summing exactly; the cashier's allocation; a hand-computed month of collections per doctor and service from allocations |
| 41 | `ratesSeen[]` older than the current rates → 409 `rates_changed` with the fresh rates, nothing written; the retry with the new ids saves |
| 8, 33 | Override without `billing.rates.override` in the branch 403; out of bound 400 with `maxPct`; applied and audited with both rates, ids and codes only |
| Sessions | 409 `no_open_session`, `session_awaiting_approval`, `session_past_day` (Azaz and Aleppo zones); a payment's cash movements per currency on the session; `receiptCount` and `roundingTotal` on the session and the Z report |
| OD-201 | Two invoices (USD then SYP) on one receipt: worked out in USD, each invoice paid in its own currency, oldest settled first |
| Invoices | `invoice_not_payable` for draft, voided, paid; different patients or branches 400; `overpaid_choose`; `payments[]` and `currencyLocked: payment`; a zero-total invoice paid at issue; two concurrent payments on one invoice never over-apply; a replayed `commandId` returns the first receipt |
| 47 (data) | Receipt print fields at 58, 80 mm and A5 against a hand-computed receipt; `copy` on the second print; another branch 404; a doctor not the patient's 404 |
| Isolation | `receipt`, `receipt_line`, `receipt_invoice`, `payment_allocation` cross-tenant cases; route matrix rows for every new route |

Estimated hand-written lines: ~5,400 (budget ~4,000; above it by the owner's choice, OD-200). Re-estimated 2026-12-13 from A-06-04b (~4,900 against ~3,100) and A-06-05 (~5,200).

## Stopped at
Built and reviewed 2026-12-13: checkpoints 1–4 committed, review findings fixed, evidence written; PR open.

## Build decisions (2026-12-13)
- **`change` cash movement.** Change given back in a currency the receipt took more of than it gave is a negative `change` movement (receipt required) instead of a negative `sale`; a sale stays positive (A-06-05's check). The session's sales per currency are net of change.
- **Receipt counts and rounding** come from the `receipt` table (count and Σ `rounding_base_minor`), no longer from distinct movement receipt ids: a fully non-cash or zero-net receipt still counts.
- **Two tables beyond the plan's four:** `receipt_print` (append-only; any print after the first is a copy) and `receipt_counter` (yearly numbers `YYYY-NNNNNN` per clinic, as invoices).
- **`cash_movement.receipt_id` foreign key** is declared in the custom migration (the sessions schema cannot import the receipts schema without a cycle).
- **Payment needs `billing.cash.session` too.** The routes take `billing.charge`; the service also needs `billing.cash.session` in the invoices' branch (a payment goes into the member's own drawer). A doctor holds `billing.charge` but not the drawer key by default: 403.
- **Session states:** `counting` answers 409 `session_not_open`; `awaiting_approval` `session_awaiting_approval`; open or counting on an earlier branch day `session_past_day`.
- **Preview never raises `overpaid_choose`** (only the payment does); it shows the over-payment as credit.
- **`ratesSeen[]`** is compared with every rate in force in the branch for an enabled currency (the ids the preview returns); any missing id is 409 `rates_changed`.
- **Override:** the payment's own rate replaces the receive side of that currency for every tender in it; the give side becomes the lower of its give and the override. Audit `billing.rate_override_applied` carries `{ currency, reasonCode, rateId }` (today's rate row it replaced).
- **No rate today (OD-202):** only the receipt's own currency may be taken at the invoice's snapshot rate; `remainderIn` lists the invoice currency, plus other enabled currencies only when both have a rate today.
- **Rate shapes moved** to `billing-rate-shapes.ts` (errors.ts ↔ billing-rates.ts cycle); new validation reason `change_currency` (a change currency listed twice).
- **Receipt contract** adds `patientId`, `branchId`, `currency`; `copy: boolean`. Print items are each paid invoice's lines (another currency converted at the receipt's stored rate); `total` is what the invoices owed before the receipt, `remaining` what is left after it.
- **Zero-total invoice:** issued straight to `paid` (the invoice guard allows draft → paid at total 0).
- **Support sessions** read and print receipts without recording a print.
- **After review:** a tender or change currency outside the branch's enabled currencies or the session's is 400 `currency_off`; an override in a currency that also has a non-cash tender is 400 `override_non_cash` (new reason); change given at an override below the give side records the override (no rate row); the payment locks the cashier's session after its invoices, so a count waits for it; a command id is held by a transaction advisory lock, so a racing retry answers the first receipt; a credit that rounds to 0 in the base stays as the rounding line; a transfer's part may not exceed what is due (400 `transfer_over_due`, new reason), so change, rounding and credit only come from cash; the override audit falls back to the invoice's snapshot rate id; a receipt's prints run one at a time (transaction advisory lock), so only the first is the original. Open question OD-203: `drawerShort[]` lets a cashier bisect the own expected balance (security review N1).
- **The cashier's allocation** redistributes within each invoice's oldest-first share; it does not move money between invoices (pick the invoices instead). Recorded (reviewer N3).
- **Chart merge:** receipts stay on the chart that took them (append-only; merge step `receipt_patient_fk` keeps them); their invoices move with `invoice_patient_fk`.
- **Preview** takes no `ratesSeen` and never answers `rates_changed`; the contract row says so (reviewer N7).
- Azaz and Aleppo zones are not tested separately for `session_past_day` (A-06-05's helper is zone-aware and tested there).

## Migrations
- `20261213034714_a06_receipts` (generated): the six receipt tables, `cash_movement` kind `change` and its checks, `billing_command` kind `payment`. Rollback: drop the six tables; restore the two checks.
- `20261213034715_a06_receipt_policies` (custom): ENABLE + FORCE RLS and policies, grants (SELECT, INSERT; counter also UPDATE), the append-only trigger on five tables, `cash_movement_receipt_fk`, and `invoice_guard()` replaced (paid amount rises only, states move forward with the paid amount, the currency lock written once). Rollback: drop the trigger and the foreign key, restore A-06-04b's `invoice_guard()`.

## Locked test changes
- `packages/db/test/receipt-guards.test.ts`: the `PrintCopy` import moved down (import order; format only, reviewer B4).

## Evidence
- `pnpm verify:full` (2026-12-13, before the last fix): every step green but three. `typecheck+lint+test` and `ui-browser` failed on `packages/ui` `call-flash.review.test.tsx` (StrictMode case), and `e2e` failed on `clinic-web-a05-board.spec.ts` (2). Both passed when re-run alone on the same tree (1/1; 6/6), so they are flakes, logged in the backlog. `drift`, `build` and `boot` were green.
- `pnpm verify` (fast, affected): the first run failed on `@shifa/api-client-dart` because the four receipt fixtures had no Dart decoder. They were added to `test/fixtures_test.dart` (290 passed). Final run: `verify (fast, affected since 318ce232e)` format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test PASS; "all green".
- API billing suite: 25 files passed (`payments*`, `payment-rules`, `receipts`, `payments-guards` and the earlier billing files). Route, table-access, support and merge-step matrices pass.
- Isolation and privileges suite (`packages/db`): 982 passed, including `receipt` and `invoice` isolation cases and `receipt-guards`.
- Screenshots / recordings: none (API slice).
- Reviewer and security-reviewer findings fixed: currency outside the branch or session (`currency_off`); override with a non-cash tender (`override_non_cash`); change at a lowered override recorded; session locked after the invoices; command id under an advisory lock (racing retries); a credit that rounds to 0 kept as rounding; transfer above what is due (`transfer_over_due`); override audit fallback rate id; receipt prints serialised; the `receipt_patient_fk` merge step; receipt-guards import order; preview contract row.
- Deferred to the backlog: N5 (override with no rate today), N6 (print figures through the stored rate), receipts of merged charts, `session_not_open` untested, a paid invoice voidable at the database, the allocation unaudited. Open question: OD-203 (`drawerShort[]`).

## Notes for the next session
- Reuse A-06-05's exports: the expected balance per currency (`drawerShort[]`), the past-day helper (`session_past_day`), the session state (`session_awaiting_approval`); `billing_command` for idempotency; A-06-03's `checkOverride` (check the permission first).
