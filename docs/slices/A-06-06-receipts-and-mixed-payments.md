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

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: golden test of the domain example and the spec's 400 USD story; property test (lines + rounding = amount applied, no drift) through the API; drawer-short warning; allocation unit tests and a hand-computed month per doctor and service; concurrency of two payments on one invoice; isolation cases.
Estimated hand-written lines: ~4,300 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الدفع» (`POST /billing/payments/preview` with `drawerShort`, `POST /billing/payments` with several invoices oldest first, `ratesSeen` and 409 `rates_changed`, residue to rounding or credit, transfer with reference, override applied), the receipt print data (`GET /billing/receipts/:id/print`), «دفع الكل، الأقدم أولًا».
- Spec criteria added: 39 (gaps 14–17), 40 (gap 18), 41 (gaps 19, 20), 47 (receipt print; gaps 34–36); improvements 8 and 10 are on screen (A-06-11a) over this slice's answers.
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
