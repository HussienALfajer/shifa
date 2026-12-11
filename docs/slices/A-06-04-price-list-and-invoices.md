# A-06-04 Price list, invoices, discounts, numbering and void

Status: Planned · Tier: T0 · Branch: `feat/A-06-04-price-list-and-invoices`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 10–14, 33 (discount above limit, issued, voided) · Requirements: BIL-12 to BIL-17, SCH-05, PLT-03 (branch prices)

## Goal
Reception opens an invoice from the queue card, appointment or chart with the visit type's service on it, in the service's currency, with discounts, and issues or voids it.

## Plan
1. Contracts — services, branch prices, invoice, invoice lines, balance with equivalents.
2. Database — `service` and `service_branch_price`; `appointment_type.default_service_id` (expand on A-04's table); `invoice` and `invoice_line` with rate snapshot and base total; the yearly clinic sequence never reused (provisional numbers reserved for A-06-08).
3. API — price list routes (`billing.setup.manage`); invoice open/add/remove/discount/issue; invoice currency change while unpaid; discount limit (`billing.discount.above_limit`); void with reason (`billing.void`; payments must be refunded or credited first, checked from A-06-07); balance with today's equivalents.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: API tests of branch price, invoice currency and snapshot, discounts and their permission, states, void, numbering without reuse under concurrency; doctor sees own patients only; isolation cases; audit rows.
Estimated hand-written lines: ~4,200 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
