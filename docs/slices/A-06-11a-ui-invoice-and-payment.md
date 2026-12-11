# A-06-11a UI code 2a: the invoice drawer and the payment dialog

Status: Planned · Tier: T0 · Branch: `feat/A-06-11a-ui-invoice-and-payment`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 11–17, 21, 35–42 on screen; the payment dialog uses `@shifa/money` with the server authoritative · Requirements: BIL-13 to BIL-23

## Goal
Reception invoices from the queue card, appointment or chart and takes a mixed payment with change, rounding or credit, a deposit on a draft and a transfer.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — the invoice drawer and the payment dialog; entry from A-05's queue card, A-04's appointment detail and A-03's chart.
5. Flutter — none.
6. End-to-end — journeys: the spec's mixed payment with change; a partial payment.

Split from the planned A-06-11 at A-06-01 checkpoint 3 (owner, 2026-12-11); installments, refunds, void and the balance card are A-06-11b. The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: page tests per state (exact, over, under, no rate, stale, override, drawer short, rate changed while open, save failed); screenshots against the real backend; journeys.
Estimated hand-written lines: ~3,300 (budget ~4,000; set at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Invoice` (19 states) and `A06Pay` (16 states), each with `…Tablet`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الفاتورة» and «الدفع», online rows (offline rows are A-06-13).
- Spec criteria on screen: 11–17, 21, 35–42; improvements 5–10.
- Components: TenderRow (A-06-09).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
