# A-06-12 UI code 3: «صندوقي», «الصناديق», receipts and the Z report

Status: Done (#284, 2026-12-15) · Tier: T1 · Branch: `claude/cool-ramanujan-n1exzn` (cloud session; the planned `feat/A-06-12-ui-drawer-close-and-prints` is not used)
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
- 2026-12-15, `packages/web-shell/test/a06-sessions.test.tsx`: added 'a count awaiting approval is not «كلها مغلقة» though every drawer is counted'. The journey found that a currency whose only drawer was counted but awaiting approval read «كلها مغلقة»; no assertion was changed or removed (OD-148).
- 2026-12-15, `packages/web-shell/test/a06-drawer.test.tsx` (review B1, B2): added 'counts any currency by notes, one currency at a time (criterion 46)' and 'after a refusal on the second currency, a resend carries only what was not saved'. Unlocked, the two tests added, relocked; no assertion changed or removed (OD-148).

## Stopped at
2026-12-15: all three checkpoints built: «صندوقي», «الصناديق» and approval, the prints (receipt 58/80/A5 on «قبض وطباعة الإيصال» and «طباعة نسخة», the invoice A5 from the invoice's «المزيد», the Z report 80 mm/A4 from both pages) on a shared print path (`src/print/print-page.tsx`, A-05's ticket print moved onto it), and the journey `e2e/tests/clinic-web-a06-drawer.spec.ts` (16th seeded clinic). Reviewed; PR opened.

## Evidence
- Page tests: `a06-drawer` (locked), `a06-sessions` (locked, 13), `a06-print` (locked, 14); every `test/a06*` file green (21 files, 246 tests).
- Journey: `clinic-web-a06-drawer` 5/5 (open with a 500 TRY float, a sale whose receipt prints, an expense with the drawer blind, the blind close short 10 TRY above the threshold, the owner's approval with a note); `clinic-web-a06-pay` and `clinic-web-a06-account` green with the new «قبض وطباعة الإيصال».
- Screenshots (light and dark, axe clean): «صندوقي» none, open, count, result; «الصناديق» day and approve; compared with `A06Drawer`, `A06Sessions` and `A06SheetReceipt`. The comparison found cards drawn with an undefined `border-border-subtle` class (a black border; also in five earlier billing files, all now `border-border-default`), a stray icon on «مصروف», and a receipt id in «الرقم» (now «—»).
- Prints as raster images (journey, `E2E_SHOTS`): the sale's receipt at 80 mm and the approved session's Z report at 80 mm, from the real print page (`e2e/support/prints.ts`, `paperShot()`), compared with `A06SheetReceipt`.
- Review (reviewer agent, 2026-12-15): 4 blocking, 7 notes. Fixed: B1 (a safe deposit resent after a partial refusal sends only what was not saved, the page re-read), B2 (any currency counted by notes, one currency's notes at a time), B3 (the refund's receipt prints once saved, «طباعة نسخة», also when the void dialog takes it), B4 in part (the SYP display puts the pound first in what is owed on the receipt and the A5 invoice; raster images from the journey), N1 (movements only on an open drawer), N5 (contract doc), N6 (the journey waits for the print), N7 (the float refuses an amount the field cannot take). Deferred to `docs/backlog.md`: compared golden images (B4, as A-05-12's tickets), N2 (Z report A4 from «الصناديق»), N3 (an A5 receipt on screen), N4 (no «مراجعة وموافقة» on one's own session).
- Journeys: `clinic-web-a06-drawer` 5/5, `clinic-web-a06-pay` 4/4, `clinic-web-a06-account` 3/3 (each journey that prints now catches the print in the tab: a real `print()` blocked headless Chromium and the receipt's print page closed an open menu).
- `verify` (fast, affected): all green (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test). `verify:e2e`: all green, 88 journeys passed.

## Notes for the next session
- The print tests of checkpoint 3 (`a06-print.test.tsx`) and the review's tests (`a06-print-refund.test.tsx`) were written beside the code, not before it; the page tests of checkpoints 1 and 2 were written first.
- Golden images of the prints were not made: the prints are checked as DOM (widths, «نسخة», digits, lines) in happy-dom; a raster check would need the journey's browser.
