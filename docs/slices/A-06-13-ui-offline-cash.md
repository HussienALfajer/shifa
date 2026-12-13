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

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: page tests of offline states; the S1 suite extended; journey of an offline sale.
Estimated hand-written lines: ~2,900 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Sync` (and `A06SyncTablet`) on A-05's page, and the offline states of `A06Rates`, `A06Invoice`, `A06Pay`, `A06Balance`, `A06Drawer` and the offline receipt on `A06SheetReceipt`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): the offline rows of every screen, the snapshot's `billing` block and the after-sync lists (numbers made final with reprint, paid twice, conflicts, information); a failed save offered as «حفظ على هذا الجهاز» (gap 20).
- Spec criteria on screen: 27, 28, 48.
- Components: Receipt, TenderRow (A-06-09).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
- A-06-08's plan (2026-12-14) adds conflict `session_closed` (OD-208: a late receipt on a session closed from another device, shown with the conflicts' row shape and «فتح صندوقي») and notice `service_inactive`; neither was drawn at A-06-01.
