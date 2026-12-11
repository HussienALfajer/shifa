# A-06-13 UI code 4: offline cash and after sync

Status: Planned · Tier: T0 · Branch: `feat/A-06-13-ui-offline-cash`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 27, 28 on screen · Requirements: SCH-31

## Goal
On an offline reception device a cashier invoices, takes payments and refunds at the last synced rate with «دون اتصال» receipts; after sync «بعد المزامنة» lists remaps with reprint.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — A-05-13's IndexedDB store and outbox gain prices, rates and billing commands; offline invoice and payment states; online-only actions disabled with the reason; «بعد المزامنة» rows for invoices and receipts; offline store cleared at sign-out.
5. Flutter — none.
6. End-to-end — the S1 offline suite on the real module: offline sale and refund, sync, remaps, a double payment.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: page tests of offline states; the S1 suite extended; journey of an offline sale.
Estimated hand-written lines: ~2,800 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
