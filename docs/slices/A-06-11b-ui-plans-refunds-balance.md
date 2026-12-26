# A-06-11b UI code 2b: installments, refund, void and the patient's balance

Status: Done (#283, 2026-12-15) · Tier: T0 · Branch: `claude/tender-ptolemy-kvr76a` (cloud session; the planned `feat/A-06-11b-ui-plans-refunds-balance` was not used)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 13 (void), 18–20, 43–45 on screen · Requirements: BIL-20 to BIL-22

## Goal
Reception sets an installment plan, refunds within what was paid, voids an invoice (with its payments refunded or credited first) and takes a deposit with no invoice; the chart shows the patient's balance and movements.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — the installment, refund and void dialogs; the balance card and «الحركات» in A-03's chart.
5. Flutter — none.
6. End-to-end — journeys: an installment plan and its down payment; a refund; a void with payments.

Split from the planned A-06-11 at A-06-01 checkpoint 3 (owner, 2026-12-11). The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: page tests per state of `A06Plan` and `A06Balance`; screenshots against the real backend; journeys.
Estimated hand-written lines: ~1,800 (budget ~4,000; set at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Plan` (13 states) and `A06Balance` (10 states), each with `…Tablet`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «التقسيط والاسترداد والإلغاء» and «حساب المريض», online rows.
- Spec criteria on screen: 13 (void), 18–20, 43–45; improvements 11–15.
- Components: TenderRow for the refund lines (A-06-09).

## Contract check (step 1, 2026-12-15)
Every route and error code of the rows «التقسيط والاسترداد والإلغاء» and «حساب المريض» is in the built API: `PUT /billing/invoices/:id/plan`, `POST /billing/refunds/preview`, `POST /billing/refunds`, `POST /billing/invoices/:id/void`, `GET /billing/patients/:id/balance`, `GET /billing/patients/:id/movements`, and a deposit with no invoice through `POST /billing/payments` (`kind: deposit`, `patientId`). Codes found in the API and its tests: `plan_sum_mismatch` (its `difference` in the figures), `past_due_date`, `not_issued`, `paid_installment_locked`, `stale` (the fresh invoice), `refund_exceeds_paid` (`cap.base`), `has_payments` (`paid`), `refund_target`, `refund_currency`, `no_open_session`, `session_past_day`. No mismatch: no API change.

## Built
- The invoice drawer's «المزيد» (issued, partly paid, paid) offers «خطة تقسيط» (balance owed and `billing.charge`), «استرداد» (something paid) and «إلغاء الفاتورة»; a member without the key sees the dialog's reason and a disabled button (`refundNoPerm`, `voidNoPerm`).
- `src/billing/plan/`: a new plan split in four with monthly dates, «إضافة قسط» and «توزيع الباقي بالتساوي شهريًا» (improvement 11), the running check (`planMismatch`), «حفظ وقبض الدفعة الأولى» into the payment dialog; the read-only plan with its late installment; editing with paid rows locked.
- `src/billing/refund/`: lines filled from the server's preview (debounced) until touched, «كله بالليرة» when the drawer lacks dollars, cash or the patient's credit, and a kept command for a retry after a lost answer.
- `src/billing/void/`: the reason, the note and «فتح فاتورة جديدة بنفس البنود بعد الإلغاء»; with payments, refund or credit first from the dialog, then the void; the server's new draft opens.
- `src/billing/balance/`: the chart's «الحساب» card (owes, overdue, credit, both, clear, never; doctor read-only; 404 draws nothing), «دفع الكل، الأقدم أولًا», «دفع القسط المتأخر», «عربون أو رصيد» (a deposit with no invoice through the payment dialog, `inv: null`), the open invoices and «الحركات» with «عرض المزيد».
- Review fixes (`test/a06-account-review.test.tsx`): a refund whose answer was lost is kept outside the dialog (`pay/pending.ts`) and retried with the same command after a reopen, its fields locked; a refused preview shows its reason; installments a payment reached in part stay locked; a stale plan redraws the fresh rows; without `billing.charge` the void asks for no new draft; a failed movements read says so.
- After a write the answered invoices go in the cache and the rest of billing is read again (`settleInvoices`); the answered invoices are not read again.

## Deviations
- Prints («وطباعة» on refund and void receipts) are A-06-12's; the offline states (`voidOffline`, the balance's `offline`) are A-06-13's.
- «الحركات» is a plain table, like the rates history, not DataTable.
- A red-phase test was rewritten before any code: "not offered without billing.charge" could not reach the drawer (the due list shows no button without the key); it became "a paid invoice offers no plan but a refund".

## Locked test changes (OD-148)
- `test/a06-plan.test.tsx`, `amountOf`: `input[inputmode="decimal"]` matched nothing (NumberInput has no such attribute), then `input[role="spinbutton"]` matched the date picker's segment first. Now the spinbutton inside `[data-slot="plan-amount"]`. Same assertions.
- `test/a06-balance.test.tsx`, the open-invoices order: read from `[data-testid="open-invoices-card"]` (the drawing puts open invoices in their own card, not in «الحساب»). Same assertions.
- `test/a06-refund.test.tsx`, the credit radio: its text is in the label around the radio, not in the radio element; found by `closest('label')`. Same assertions.
- `test/a06-refund.test.tsx`, "sends the lines…": now expects no `lines` on an untouched cash refund (review B1: explicit lines are a part refund on the server, floored to cash units, so a "full" refund could leave the invoice partly paid and block the void). The other assertions are unchanged.

## Stopped at
Built, reviewed, `verify` green; PR opened.

## Evidence
- `pnpm verify` and `pnpm verify:e2e` (2026-12-15, every journey; e2e PASS in 326 s): format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test all PASS (web-shell: 149 test files, every test green).
- Journeys: `e2e/tests/clinic-web-a06-account.spec.ts`, 3 passed against the built API and a real database (15th seeded clinic), axe clean in light and dark on every `look()`.
- Isolation suite: no API or database change.
- Screenshots (`E2E_SHOTS`, kept outside the repository): `a06-plan-new`, `a06-plan-view`, `a06-balance-owes`, `a06-refund-full`, `a06-refund-saved`, `a06-void-paid`, `a06-void-unpaid`, `a06-void-replacement`, `a06-balance-after-void`, light and dark, compared with `A06Plan` and `A06Balance`. The first run showed the plan rows too narrow (amounts cut, date segments under the 24 px target size): the rows now put the name above the date and the amount.
- Reviewer findings fixed: refund lines left untouched are not sent (B1); a refused preview shows its reason (B2); part-paid installments stay locked (B3); a stale plan redraws the fresh rows (N1); no new draft asked without `billing.charge` (N2); a failed movements read says so (N3). Security review: a lost refund kept outside the dialog (B1) and its fields locked (N1). Deferred to backlog: review N4, N5, N7; the reads' audit question.

## Notes for the next session
<only what is needed to resume>
