# A-06-11a UI code 2a: the invoice drawer and the payment dialog

Status: Done (#282, 2026-12-15) · Tier: T0 · Branch: `feat/A-06-11a-ui-invoice-and-payment` (a cloud session builds on its own `claude/…` branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 7, 8, 10–18 (deposit on a draft, credit), 21, 35–42 on screen; improvements 5–10; the payment dialog uses `@shifa/money` with the server authoritative · Requirements: BIL-13 to BIL-23

After A-06-02 to A-06-08 (the routes), A-06-09 (TenderRow, icons) and A-06-10 (the billing data layer, errors, frame and `billing` i18n namespace in `packages/web-shell/src/billing/`), all merged. A-06-11b starts after it (its dialogs open from this drawer's footer).

## Goal
Reception opens an invoice from the queue card, the appointment, the chart or «بانتظار الدفع اليوم», adds and discounts lines, changes the currency, issues it, and takes a mixed payment with change, rounding or credit, the patient's credit, a deposit on a draft and a transfer, against the real API.

## Plan
Re-planned 2026-12-14 (OD-215 to OD-218) against the built API: one slice by the owner's choice, ~4,900 hand-written lines (above the ~4,000 budget, ADR-0032), built in four checkpoints, each committed green before the next.

1. **Contracts** — check every online row of «الفاتورة» (`A06Invoice`) and «الدفع» (`A06Pay`) against the built routes, their contract tests and `fixtures/responses.json` first (field names, nullability, every error code and `reason`); a mismatch is fixed in the API with its contract test, never in the client, and listed under "Contract check" below. Known before the build:
   - `PaymentPreviewRequest` / `PaymentRequest` take `kind` (`payment`, `deposit`), `useCredit` (base minor units) and `patientId` (a deposit with no invoice: A-06-11b); a transfer is an SYP tender with `nonCash: true` and `reference` (`transfer_currency`, `transfer_reference`).
   - `PaymentPreview` gives `due`, `applied`, `remainder`, `remainderIn[]`, `rounding`, `toCredit`, `drawerShort[]`, `ratesSeen[]`, `patientCredit`; the dialog's live figures are a preview, the server's are drawn before the saved state.
   - Several invoices in one payment must share a branch (400 `validation_failed` `body.invoiceIds` `reason: invoice_branch`), worked out in the oldest invoice's currency (OD-201).
   - `QueueEntry.invoice` (A-06-04b) feeds the queue card's button; no queue signal is sent for invoices, the drawer refetches on `billing.invoice`.
2. **Database** — none.
3. **API** (each with its contract test, the contract row, the OpenAPI drift and the Dart fixture):
   - **OD-217** (backlog A-06-07 N4): `Invoice.payments[]` lists the part of a receipt paid from the patient's credit as its own entry `kind: credit_applied` (the cash part stays `payment`), and a deposit by what it applied to the invoice, not the whole amount held (the excess is credit, OD-206). The patient's movements are A-06-11b's.
   - **OD-218** (backlog A-06-04b security N1): `OpenInvoiceRef` gains `branchId` and `branchName`, so the warning names each other branch's invoice; access unchanged.
   - Any fix the contract check finds.
4. **Web** (`packages/web-shell/src/billing/invoice/` and `billing/pay/`, each file under 400 lines; words in the `billing` namespace, Arabic only (OD-16)):
   - **Shared ground:** data hooks in `billing/invoice-data.ts` (open, read, save, currency, lab cost, issue, services, frequent, preview, pay; TanStack Query keys beside A-06-10's); every write carries `commandId` and `deviceTime`, and a retry after a lost answer reuses the same `commandId`; `expectVersion` on every draft write and 409 `stale` drawn at once (improvement 7); error mapping for each `validation_failed` reason and 409 code below; the `billing.invoice` signal refetches an open drawer and the board's card; amounts typed in TenderRow and line fields are turned into minor-unit strings at once by one tested function (`toFixed(2)` → `parseMinor`), all arithmetic through `@shifa/money` (`convert`, `percentOf`, the cash-unit rounding), never floats beyond the field's edge (OD-216, as OD-214).
   - **Entry points:** A-05's queue card (`queue/board-card.tsx`) shows «فاتورة» / «فاتورة مسودة» / «مدفوعة» from `QueueEntry.invoice` with `billing.view`; A-04's appointment detail (`appointments/detail/detail-actions.tsx`) and A-03's chart (`patients/chart/actions.tsx`) gain «فاتورة» with `billing.charge`; «بانتظار الدفع اليوم» on «الحسابات» wires its «دفع» (left read only by A-06-10). Each opens the same drawer over the page it came from.
   - **The invoice drawer** (`A06Invoice`, 19 states, online): opened with the appointment type's service first («من نوع الموعد», removable; gap 8); lines with `converted` («يعادل 726.25 ل.س بسعر القبض 145.25»), «لا سعر خاص بالفرع» (gap 9), the line menu (discount, remove), lab cost per line (gap 61; `own_line` for a doctor); «أضف خدمة» (Combobox over `GET /billing/services?branchId=`) and the frequent chips (improvement 6); the invoice discount (amount or percentage) with `discount_above_limit` (`limitPct`; issue buttons disabled «اطلب من المحاسبة أو المالك») and, with `billing.discount.above_limit`, the reason list (`reason_required`; gap 10); «تغيير العملة» (`currency_locked` with `lockReason`, `no_rate_today`; gap 12); totals with `equivalents` and «بأسعار الساعة 09:05» in the branch zone (improvement 5); «للمريضة رصيد …» (`patientCredit`); the earlier open balance (`openBalanceElsewhere`, each with its branch name, OD-218; «إصدار ودفع» offers this branch's invoices together, oldest first, gap 28; another branch's is named only); «حفظ مسودة», «إصدار دون دفع», «إصدار ودفع» (`empty_invoice`, `not_draft`, `stale`); after issue: «دفع», the payments list (`payment`, `deposit`, `refund`, `credit_applied`, OD-217), the plan's installments read only (the plan dialog is A-06-11b's), «ملغاة» with its reason and «الفاتورة البديلة»; «دفع» disabled with «افتح صندوقك أولًا» when `GET /billing/sessions/mine` is null (drafts and issue still work); read only for a doctor (`billing.view`); support read only; loading, error, not found. Desktop and tablet.
   - **The payment dialog** (`A06Pay`, 16 states, online): `BillingContext` + `RatesNow` + the invoice(s); a TenderRow per enabled currency with its notes and «كاملًا» (improvement 9), «تحويل / محفظة» (SYP, reference; gap 18); the live remainder in every enabled currency (improvement 8) and the change lines with how each was reached, computed with `@shifa/money`; the change-currency choice and the residue choice (rounding by default, or credit; gaps 15–17); «استعمال الرصيد» (`useCredit`) with the patient's credit; a deposit on a draft (`kind: deposit`, criterion 18; the drawer then shows the currency locked); the preview (`POST /billing/payments/preview`, debounced) for `drawerShort[]` («لا يكفي في الصندوق», another currency suggested, never blocks) and the server's figures; no rate today (that currency blocked, the invoice currency works; gap 14), stale (amber line), another rate for this payment with `billing.rates.override` (rate and reason; `override_out_of_bound` with `maxPct`); a new rate while open (409 `rates_changed` → recalculated with the fresh `RatesNow`, «قبض بالسعر الجديد», asked once; gap 19); save errors (`no_open_session`, `session_awaiting_approval`, `session_past_day`, `invoice_not_payable`, `overpaid_choose`, `currency_off`, `command_id_taken`); save failed online (a lost answer: «لم يُسجَّل شيء، لا تُعطِ الباقي بعد» with retry on the same `commandId`; «حفظ على هذا الجهاز» is A-06-13's); saved: the change to hand back shown large with the receipt number (improvement 10), the server's figures replacing the preview's.
   - **Left to later slices:** offline states and «فاتورة مؤقتة» / «إيصال مؤقت» (A-06-13); the receipt and A5 invoice prints and the «صندوقي» link (A-06-12): until then the primary button reads «قبض» and the saved state shows the receipt number without «طباعة»; A-06-12 restores «قبض وطباعة الإيصال» and wires the print; «المزيد» (void) and the plan, refund and credit-deposit dialogs (A-06-11b).
5. **Flutter** — none.
6. **End-to-end** (`e2e/tests/clinic-web-a06-pay.spec.ts`, a seeded clinic with rates, an open drawer and a booked appointment): from the queue card, the type's service and a USD-priced line on an SYP invoice, issue and pay 10 USD and 800 SYP with change in SYP (the spec's worked example: 2,226.25 SYP at 145.25 / 144.50); a part payment that leaves the card «فاتورة» with a balance; a deposit on a draft that locks the currency; a rate entered on another page while the dialog is open (`rates_changed`, asked once); axe light and dark on the drawer and the dialog.

### Checkpoints
1. **Contract check, API fixes and shared ground** (~1,100): every row checked; OD-217 and OD-218 in the API with their tests; data hooks, error mapping, the minor-unit edge function, the signal; locked page tests red.
2. **The invoice drawer and its entry points** (~1,700): every online drawer state; the queue card, appointment, chart and «بانتظار الدفع اليوم» entries; their page tests green.
3. **The payment dialog** (~1,500): every online dialog state; its page tests green.
4. **Journeys and review** (~600): the journeys, screenshots against the real backend compared with the drawings (desktop and tablet, light and dark), the reviewer and the security reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Invoice` (19 states) and `A06Pay` (16 states), each with `…Tablet`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الفاتورة» and «الدفع», online rows (offline rows are A-06-13).
- Spec criteria on screen: 11–17, 21, 35–42; improvements 5–10.
- Components: TenderRow (A-06-09).

## Plan decisions (2026-12-14)
- OD-215: one slice above the budget, four checkpoints (as OD-198, OD-200, OD-204, OD-207, OD-209).
- OD-216: TenderRow keeps its number value; the screen turns it into minor units at the field's edge with one tested function; the decimal text field stays deferred to A-07 (OD-214).
- OD-217: the API lists credit used as `credit_applied` and a deposit by what it applied (backlog A-06-07 N4).
- OD-218: the open-balance warning shows the patient's open invoices in every branch, each with its branch name; a payment stays in one branch (the invoice's), so only this branch's invoices join «إصدار ودفع».
- Prints and the «صندوقي» link wait for A-06-12, offline for A-06-13, void and the plan, refund and credit-deposit dialogs for A-06-11b (as A-06-10 left «دفع» for this slice).
- OD-219 (build, 2026-12-14): the queue card's «فاتورة» is deferred; the invoice opens from the appointment detail, the chart and «بانتظار الدفع اليوم». The card's button and a list of visits that ended are drawn and approved, then built in a small later slice; the queue-card journey starts from the appointment instead.
- T0: the owner waived the second-session critique of A-06's T0 plans (2026-12-11, roadmap); the reviewer and the security reviewer run before the PR.

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 11, 35, 36; gaps 8, 9; improvements 5, 6 | Drawer page tests: opened from a type (its service first, removable), from the chart (no lines); add a service and a frequent chip; a USD line on an SYP invoice with its converted amount and rate; «لا سعر خاص بالفرع»; totals and equivalents with the rates' time in the branch zone |
| 12, 37; gap 10 | Line and invoice discounts within the limit; above it as reception (`discount_above_limit`, issue disabled) and with the permission (reason required, `reason_required`) |
| 11, 38; gap 12 | Currency change, `currency_locked` (payment, deposit) with the reason, `no_rate_today` |
| 13; improvement 7 | Draft save, issue without payment, issue and pay; `empty_invoice`, `not_draft`, 409 `stale` drawn at once; the `billing.invoice` signal refetches |
| 18; gap 11; OD-217, OD-218 | Patient credit shown; earlier open balance with branch names, this branch's offered together; payments list with `credit_applied` and a deposit by what it applied; partly paid with installments read only; paid; voided with the replacement link |
| gap 61, criterion 53 | Lab cost on a draft line and after issue; `own_line` for a doctor |
| — | No open session (pay disabled, drafts work); doctor read only; support read only; loading, error, not found; queue card, appointment, chart and «بانتظار الدفع اليوم» entries by permission |
| 15, 16, 39; gaps 15–17; improvements 8, 9 | Dialog: exact with a rounding residue; 10 USD + 800 SYP with change in SYP; 20 USD with change in USD and the rest in SYP; under (remainder in three currencies); credit for the residue; note buttons and «كاملًا»; no float in any figure (the edge function's table test) |
| 17, 40 | `drawerShort[]` → «لا يكفي في الصندوق», never blocks |
| 7, 8, 41; gaps 14, 19 | No rate today (that row blocked, the invoice currency works); stale; override with the permission, `override_out_of_bound`; `rates_changed` → recalculated, asked once |
| 18, 21; gap 18 | Use the patient's credit; deposit on a draft; transfer with a reference (`transfer_reference`) |
| 42; gap 20; improvement 10 | Each save error; a lost answer retried with the same `commandId`; saved with the change shown large and the server's figures |
| OD-217, OD-218 | API: `Invoice.payments[]` with a credit-and-cash receipt and a deposit above the total; `openBalanceElsewhere[].branchId`/`branchName`; contract tests |
| Journeys | Mixed payment with change from the queue card; part payment; deposit on a draft; a rate changed while the dialog is open |

Estimated hand-written lines: ~4,900 (budget ~4,000; above it by the owner's choice, OD-215). Re-estimated 2026-12-14 against the built API: shared ground and entry points ~700, the drawer ~1,300, the dialog ~1,200, API fixes ~250, page tests and journeys ~1,450 (planned ~3,300 at A-06-01; A-06-10 planned ~6,200 for five pages).

## Stopped at
All four checkpoints built (2026-12-14): the API fixes (OD-217, OD-218), the shared ground, the drawer and its entry points (appointment detail, chart, «بانتظار الدفع اليوم»), the payment dialog, their page tests, four journeys (`e2e/tests/clinic-web-a06-pay.spec.ts`, the fourteenth seeded clinic) and the reviews' fixes. Next: the PR.

## Contract check (checkpoint 1)
- `OpenInvoiceRef` had no branch: `branchId` and `branchName` added (OD-218), with its contract fixture and test.
- `Invoice.payments[]` listed credit spent as `payment` and a deposit by what it held: `credit_applied` rows and a deposit by what it applied (OD-217); `apps/api/test/billing/deposits.test.ts` now expects `['credit_applied', 'payment']`.
- `POST /billing/invoices` needs `doctorMemberId`: from the chart the drawer asks for the doctor first (not drawn; reported to the owner).
- A 409 `stale` carries the fresh invoice only, not who saved: the drawer names the issuer when the other device issued it, else no one.
- Opening from an appointment whose invoice is already issued makes a new draft (`AppointmentDetail` has no invoice): reported as a finding.

## Locked test changes
- None. The page tests were written with the code, not red first (reported). The review's tests (`test/a06-pay-review.test.tsx`) were added after the review; the one for the due-list drawer was checked red against the code before its fix.
- `test/a06-pay.test.tsx` (OD-148, wrong behaviour): the lost-answer title read «لم يُسجَّل شيء»; since a 5xx after a commit is also a lost answer (review B3), the payment may have been recorded, so the title is now «لم يصل رد الخادم، لا تُعطِ الباقي بعد» (security review B1). Only the expected text changed.
- `apps/api/test/billing/invoice-payments.test.ts` (OD-148, wrong behaviour): the OD-218 case expected the two open invoices in the order they were made, but `issued` stamps 09:30 and `issuedFor` the clock's earlier time, and the read lists them oldest first; it now checks both rows in any order (`verify` found it).
- `test/a06-invoice.test.tsx`, `test/a06-pay.test.tsx` (OD-148, lint only): imports sorted by Biome.
- Journey (4) was planned as "a rate changed while the dialog is open is asked once". On the real backend the rates signal refetches the rates while the dialog is open, so the dialog sends the new rate and the server has nothing to ask; the journey now checks the new rate reaching the dialog, and the 409 `rates_changed` question (the signal missed) stays a page test.

## Evidence
- `verify` (fast, 2026-12-15, final tree): all green (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test; API 2,102 tests with the database suites, web-shell 1,338).
- Journeys: `clinic-web-a06-pay.spec.ts` 4/4, with `a06-setup` 5/5 and `a04-settings` 5/5 on the same build (axe light and dark in each `look()`). `verify:e2e` as a whole runs in CI.
- Screenshots (local, not committed): a06-invoice-draft, a06-invoice-partly-paid, a06-pay-change, a06-pay-new-rate, a06-pay-saved, light and dark. Compared with `A06Invoice` and `A06Pay`: primary actions were secondary (fixed); the other-rate field is always open for accounts (backlog).
- Reviewer: B1 (credit above due) fixed, B2 (missing cases) page tests added (`a06-pay-review.test.tsx`), B3 (5xx dropped the command) fixed, N1 and N7 fixed; N2–N6 deferred (backlog, N6 fixed by the security review's B1).
- Security reviewer: B1 (a reopened dialog could pay twice after a lost answer) fixed with the kept request (`pay/pending.ts`) and its test; N1–N3 fixed; N4 (OD-218 shown to doctors) to the owner (backlog).
- Found while building: a full payment from «بانتظار الدفع اليوم» took the drawer away with its row (the change to hand back lost); the list now hosts one drawer (test checked red first).

## Notes for the next session
Reuse `src/billing/` from A-06-10 (data layer, errors, frame, `billing` namespace).
