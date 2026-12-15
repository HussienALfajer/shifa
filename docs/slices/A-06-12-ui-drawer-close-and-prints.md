# A-06-12 UI code 3: «صندوقي», «الصناديق», receipts and the Z report

Status: In progress · Tier: T1 · Branch: `claude/cool-ramanujan-n1exzn` (cloud session; the planned `feat/A-06-12-ui-drawer-close-and-prints` is not used)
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

## Redraw before coding (2026-12-15)
`A06Drawer` on "Shifa Screens · Clinic web" (version `1797333047-a9e8`; `A06DrawerTablet` imports it):
- Before the count (every state but `awaiting`, `approve`, `closed`), each currency card shows the counts of sales and refunds («9 مبيعات · 1 استرداد») from `saleCount` and `refundCount`, with the float, expenses, safe deposits and float adjustments as amounts (OD-197). The transfer and wallet total is gone before the count (`nonCash` is absent then); the rounding total stays.
- «الحركات» before the count: sale, deposit and refund rows read «يظهر بعد العدّ» (`amount` absent); expense, safe deposit and change rows keep their amounts; one row per movement and currency, as the API sends them (change given is its own row).
- The expense dialog has no photo field (OD-196).
- Approved by the owner 2026-12-15.

## Contract check (2026-12-15)
- The drawing's cashier note with the count has no field in the API: dropped (OD-220); the result closes with «تمّ».
- `POST /billing/sessions/:id/adjust` had no screen: «تعديل الافتتاحي» beside the safe deposit (OD-221), redrawn.
- The cashier could not read the expense categories (settings are `billing.settings.manage`): `BillingContext.expenseCategories` (active ones, in order) added, with an API test.
- Gap 34: receipts and the Z report print on A-05's browser print path; the printer driver rasterizes.
- The slice is built in three checkpoints in one PR (OD-222): «صندوقي»; «الصناديق» and approval; prints, journey and review.

## Locked test changes
None.

## Stopped at
2026-12-15: checkpoints 1 («صندوقي») and 2 («الصناديق»: the day per currency, the day's sessions, approval or recount with a required note, the reminder, the branch and day pickers, support read-only, no key) green; next: checkpoint 3, the prints (receipt 58/80/A5, invoice A5, Z report 80/A4), the journey and the review.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
