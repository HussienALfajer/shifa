# A-06-07 Deposits, credit, installments, refunds and commission rules

Status: Planned · Tier: T0 · Branch: `feat/A-06-07-deposits-installments-refunds-commission`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 18–20, 29, 13 (void with payments), 33 (refund) · Requirements: BIL-20 to BIL-22, BIL-32, BIL-35

## Goal
Reception takes a deposit with or without an invoice, applies credit later, sets an installment plan and refunds within what was paid; the owner sets each doctor's commission rule.

## Plan
1. Contracts — deposit, credit, installment plan, refund, commission rule.
2. Database — `patient_credit` in the base currency with its rate, `installment_schedule` and `installment`, `commission_rule` with effective-from and lab-cost deduction.
3. API — deposit on any invoice or none; credit applied without re-conversion; plans on issued invoices, «متأخر» by date; refund as a change-direction receipt at give rate (`billing.refund`, reason, cap in base terms, default original currencies); void with payments refunded or credited; overpayment of all open invoices to credit only by choice; commission rule routes.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: API tests of deposit, credit applied, installments and «متأخر», refund cap and permission, void with payments, commission rule effective dates; isolation cases; audit rows.
Estimated hand-written lines: ~4,100 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): deposits with and without an invoice, credit; installment plans (`PUT /billing/invoices/:id/plan`, `plan_sum_mismatch`, `paid_installment_locked`, the schedule print); refunds (`POST /billing/refunds/preview` and `/refunds`, the cap net of change, to cash or credit); void with payments (refund or credit, then A-06-04b's void); «حساب المريض» (`GET /billing/patients/:id/balance`, `…/movements`); «عمولة الأطباء» (`GET/POST /billing/commission-rules`, `collectedSinceJoinMinor`, `before_month_start`).
- Spec criteria added: 43 (gap 21), 44 (gaps 22–25), 45 (gaps 27–29), 53 (gaps 59–62; the lab cost per line comes from A-06-04b); improvements 13, 14, 15.
- Components: none.

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
