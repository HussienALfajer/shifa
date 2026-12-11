# A-06-11 UI code 2: invoice, payment, installments, refund, void and balance

Status: Planned · Tier: T0 · Branch: `feat/A-06-11-ui-invoice-and-payment`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 11–21, 14 on screen; payment dialog uses `@shifa/money` with the server authoritative · Requirements: BIL-12 to BIL-23

## Goal
Reception invoices from the queue card, appointment or chart and takes a mixed payment with change, rounding or credit, a deposit, an installment plan, a refund and a void; the chart shows the balance.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — the invoice drawer, payment dialog, installment, refund and void dialogs, the chart's balance card; entry from A-05's queue card, A-04's appointment detail and A-03's chart.
5. Flutter — none.
6. End-to-end — journeys: the spec's mixed payment with change; a partial payment and an installment; a refund.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: page tests per state (exact, over, under, no rate, stale, override, drawer short); screenshots against the real backend; journeys.
Estimated hand-written lines: ~4,000 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
