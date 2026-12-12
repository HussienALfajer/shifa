# A-06-12 UI code 3: «صندوقي», «الصناديق», receipts and the Z report

Status: Planned · Tier: T1 · Branch: `feat/A-06-12-ui-drawer-close-and-prints`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 22–26, 31 on screen · Requirements: BIL-24 to BIL-30, BIL-36 (daily close)

## Goal
A cashier opens, works and closes a drawer blind; the owner approves differences and sees the day's close; receipts print at 58, 80 mm and A5 and the Z report at A4 and 80 mm.

## Plan
1. Contracts — contract check against the built API.
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — «صندوقي» with every state, «الصناديق», receipt and Z report print pages on A-05's print path (Vazirmatn, Western digits, «نسخة»).
5. Flutter — none.
6. End-to-end — journey: open, sell, expense, blind close with a TRY difference, approval; receipt and Z report golden images.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: page tests per state; golden images of 58, 80 mm and A5 receipts (online, offline, reprint, SYP display) and the Z report; journey.
Estimated hand-written lines: ~3,900 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Drawer`, `A06Sessions` (each with `…Tablet`), `A06SheetReceipt`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «صندوقي», «الصناديق», receipts, invoice A5 and Z report print data. Before coding, confirm the raster print path against A-05's ticket print (gap 34).
- From the A-06-05 plan (2026-12-12): before coding, redraw «صندوقي»'s cards before the count as counts of sales and refunds, not amounts (OD-197), and drop the expense photo field (OD-196); the owner approves the changed drawing.
- Spec criteria on screen: 22–26, 31, 46, 47, 49; improvements 16, 17, 18.
- Components: Receipt (A-06-09).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
