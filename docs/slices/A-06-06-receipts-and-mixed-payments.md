# A-06-06 Receipts, mixed payments, change, rounding and allocation

Status: Planned · Tier: T0 · Branch: `feat/A-06-06-receipts-and-mixed-payments`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 15–17, 21, 30, 8 (override applied to a payment), 33 (override) · Requirements: BIL-18, BIL-19, BIL-23, BIL-29, BIL-33

## Goal
Reception takes cash in any mix of SYP, TRY and USD on one receipt with change in the chosen currencies, one rounding line or credit, and the invoice's balance updated.

## Plan
1. Contracts — payment preview and payment, receipt with tender, change and rounding lines.
2. Database — append-only `receipt` and `receipt_line` (currency, amount, rate row or override, invoice and base equivalents), `payment_allocation` to invoice lines, the clinic's first posting marker set.
3. API — preview (the pure calculator) and pay in one transaction: rates as shown when started (asks once if newer), tenders at receive, change at give rounded per unit, residue to rounding or credit, under-payment remainder in every currency, drawer-short warning from the expected balance, override applied and audited, SYP transfer tender with reference; allocation oldest first or chosen; cash movement `sale` per currency.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: golden test of the domain example and the spec's 400 USD story; property test (lines + rounding = amount applied, no drift) through the API; drawer-short warning; allocation unit tests and a hand-computed month per doctor and service; concurrency of two payments on one invoice; isolation cases.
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
