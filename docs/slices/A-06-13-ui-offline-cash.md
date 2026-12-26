# A-06-13 UI code 4: offline cash and after sync

Status: Done, merged 2026-12-15 ([#285](https://github.com/HussienALfajer/shifa/pull/285)) (refined 2026-12-15; OD-223 to OD-225) · Tier: T0 (money offline, a device store, an offline outbox) · Branch: `claude/focused-darwin-9twjse` (cloud session; the planned `feat/A-06-13-ui-offline-cash` is not used)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 27, 28 on screen · Requirements: SCH-31

## Goal
On an offline reception device a cashier invoices, takes payments and refunds at the last synced rate with «دون اتصال» receipts; after sync «بعد المزامنة» lists remaps with reprint.

## Plan
Refined 2026-12-15 against the code A-06-08, A-06-10, A-06-11a/b and A-06-12 built: one slice in three checkpoints, one PR (OD-223, ~4,800 hand-written lines, above the ~4,000 budget by the owner's choice).

### Contract check (2026-12-15)
- Every A-06-13 row checks against the built API (A-06-08): the snapshot's `billing` block, billing changes, the four command types, `remaps.invoiceNumber`/`receiptNumber`, `created.invoiceId`/`receiptId`, the conflict, notice and rejection codes. No API change is needed.
- **No offline entry for a new invoice** (criterion 27): the approved entry points read the server and the queue card's button is deferred (OD-219). OD-225: «الحسابات» works from the device offline and gains «فاتورة جديدة» (a patient of today, the visit's doctor), online and offline; drawn on `A06Rates` (version `1797352583-8b21`) and approved by the owner 2026-12-15.
- **`drawerCash`** (backlog A-06-08 security M1): kept as approved (OD-224), used only for the offline «لا يكفي في الصندوق» yes or no, never shown or printed.
- **One notice per result** (backlog A-06-08 N1): «سعر جديد أثناء الانقطاع» (criterion 48) is shown once per sync when any result carries `rate_superseded` or the rates pulled after the sync are newer than the rates the commands saw; the contract records the order of notices.
- **Undrawn rows** (A-06-08 notes): `session_closed` and `invoice_voided_online` use the drawn conflicts' row shape with «فتح صندوقي»; `service_inactive` and `rate_superseded` are «للعلم» rows.
- **The patient's balance offline** (`A06Balance` `offline`): the chart is an audited server read and does not open offline; the card shows its offline state when the chart is already open and the balance read gets no answer and the patient is one of today's in the store.
- **The invoice arithmetic** (`apps/api/src/modules/billing/invoice-rules.ts`, pure): moved to `@shifa/money` (`invoice.ts`) so the device prices an offline invoice exactly as the server will; the API imports it from there.

### Checkpoint 1: the device store and the offline sale (~2,300)
1. **Store** (`offline/store.ts` version 2, `offline/billing-store.ts`): the snapshot's `billing` block kept (rates with `syncedAt`, services, context, session, `drawerCash`, open invoices, credit, counters), billing changes applied in commit order (`invoice`, `receipt`, `rate`, `service`, `session`), the provisional invoice and receipt numbers minted from the counters; trimmed and deleted with the rest of the store (spec "Data and privacy": today's branch prices and rates only, deleted at sign-out).
2. **The local billing view** (`offline/local-billing.ts`): the store's invoices with the outbox on top (an `issue_invoice` is an issued «فاتورة مؤقتة 12»; a `pay`, `deposit` or `refund` moves its totals and payments), the patient's credit, and what the drawer holds after the queued moves (for the warning only).
3. **«الحسابات» on the device**: the page sits in the reception desk (`Desk`) so it has the store; offline, the rates card shows the last synced rates and their time (`offline`, `offlineNone`), the drawer tile «دون اتصال», «بانتظار الدفع اليوم» from the local view; «فاتورة جديدة» (OD-225) online and offline.
4. **The invoice offline** (`A06Invoice` `offline`): a draft is edited on the device from today's branch prices and the stored rates (`@shifa/money` invoice arithmetic), «إصدار دون دفع» and «إصدار ودفع» queue `issue_invoice` with the next provisional number; the issued invoice reads «فاتورة مؤقتة 12» with the drawn callout; void, plan and print A5 are online only and say so.
5. **The payment offline** (`A06Pay` `offline`, `failed`): at the last synced rates with the drawn badge and callout; no server preview: the live figures are `@shifa/money`'s, the drawer shortfall from `drawerCash` and the queued moves; «قبض وطباعة الإيصال» queues `pay` or `deposit` (`invoiceRefs` naming an invoice or its `issue_invoice` command, the held session, `dueSeen`, the provisional number, `ratesSeen` with their values); online, a lost answer offers «حفظ على هذا الجهاز», which queues the same command id.
6. **The refund offline**: from a paid receipt (`receiptRef` an id or a `pay` command), the cash lines at the stored give rates; the cap is the local view's.
7. **The receipt «دون اتصال»** (`A06SheetReceipt` offline): built on the device as the print route's data (`ReceiptPrint` with `offline.ratesAt`, `provisionalNumber`) and printed on A-06-12's path.

### Checkpoint 2: «بعد المزامنة» and the offline states (~1,500)
8. **«بانتظار المزامنة»** (`A06Sync` `pending`): the works list and the billing changes waiting, in words («فاتورة مؤقتة 12: name», «إيصال مؤقت 7: name»).
9. **«بعد المزامنة»** (`A06Sync` `results`, `clean`; criteria 28, 48; gaps 37–39): «أرقام صارت نهائية» with «إعادة طباعة» (the server's print by `created.receiptId` or `invoiceId`) and «إعادة طباعة الإيصالات المتغيّرة (n)»; «دُفعت مرتين» with «استرداد الزيادة» (the patient's credit refund); «تعارضات» (`refund_exceeds_paid`, `invoice_voided_online`, `session_past_day`, `session_closed`, `allocated_oldest`) with «فتح صندوقي»; «للعلم» (`rate_superseded`, `service_inactive`); each row «تمّت المراجعة»; the rejections (`discount_above_limit`, `no_session`, `rate_unknown`, `depends_on_failed`) with A-05's refused rows.
10. **Offline states elsewhere**: «صندوقي» (`A06Drawer` `offline`: expense, safe deposit, float adjustment and close disabled with the drawn callout), the board's rate strip (`A06Rates` `offline` strip), the balance card (above).

### Checkpoint 3: journey and review (~1,000)
11. **Journey** `e2e/tests/clinic-web-a06-offline.spec.ts` against the real backend: an offline sale (new invoice, payment in two currencies, the «دون اتصال» receipt), a refund, sync, remaps listed and reprinted, and a double payment from a second device listed under «دُفعت مرتين».
12. Screenshots against the drawings, `pnpm verify`, `verify:e2e`, reviewer and security reviewer.

Tests written first (locked per checkpoint): `a06o-store.test.ts`, `a06o-local.test.ts`, `a06o-sale.test.tsx`, `a06o-pay.test.tsx` (checkpoint 1); `a06o-after-sync.test.tsx`, `a06o-screens.test.tsx` (checkpoint 2); the journey (checkpoint 3).
Estimated hand-written lines: ~4,800 (budget ~4,000; above it by the owner's choice, OD-223).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Sync` (and `A06SyncTablet`) on A-05's page, and the offline states of `A06Rates`, `A06Invoice`, `A06Pay`, `A06Balance`, `A06Drawer` and the offline receipt on `A06SheetReceipt`.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): the offline rows of every screen, the snapshot's `billing` block and the after-sync lists (numbers made final with reprint, paid twice, conflicts, information); a failed save offered as «حفظ على هذا الجهاز» (gap 20).
- Spec criteria on screen: 27, 28, 48.
- Components: Receipt, TenderRow (A-06-09).

## Built differently (checkpoint 1)
- **Device mode** (`billing/device.ts`): «الحسابات» works from the device while it is offline or while commands wait in the outbox (writes stay behind the queued ones, as A-05's do); the reads answer from the store with the outbox on top, the writes queue their command with the invoices, receipt and print the device worked out.
- The invoice arithmetic moved from the API to `@shifa/money` (`invoice.ts`) so the device prices exactly as the server does; the API re-exports it.
- Only drafts made on the device are issued offline; a draft the server holds opens read-only until the internet is back.
- «فاتورة جديدة» sits in the header of «بانتظار الدفع اليوم» (the drawing puts it in the page head beside «عربون دون فاتورة», which is not built); it shows on a device holding today.
- Offline «المزيد» lists only the refund; void, plan and print A5 are left out (the drawing shows them disabled with «يحتاج اتصالًا»): checkpoint 2 draws them disabled.
- Offline payment is cash at the last synced rates only (transfer and a rate override need the network, `payOfflineCashOnly`); the offline callout does not show the receipt's provisional number (it is minted at save); frequent services are empty offline.
- An online payment or refund whose answer was lost: the payment offers «حفظ دون اتصال» (same `commandId`, the server answers `replayed` if it had recorded it); the refund keeps A-06-11b's retry.

## Built differently (checkpoint 2)
- «بعد المزامنة» shows the billing rows inside A-05's section (`billing/offline/after-sync.tsx`, rows from `offline/after-sync-billing.ts`); A-05's own groups no longer list a billing command's conflicts or notices (its notice row only knew `auto_no_show_undone`). Billing rejections stay with A-05's refused rows. «تمّت مراجعة الكل» and the banner's count cover both.
- «بانتظار المزامنة» names the billing changes with the patient as drawn («فاتورة مؤقتة 12: name»); A-05's own rows keep no name (A-05-13).
- «دُفعت مرتين»: the server's notice carries the credit only, so the row says the two payments were kept and the excess became credit, without the other device's amount and time drawn on `A06Sync`. «استرداد الزيادة» opens the refund dialog on the patient's credit at the excess of the row (audit BIL-10; `patientId` target, cash; the paid list and the cash/credit choice hidden).
- «سعر جديد أثناء الانقطاع» is one row per sync (contract note added).
- «صندوقي» offline: the tile reads the session the device holds; the drawer page sits in the desk, keeps its last read and disables the expense, safe deposit, float adjustment and close under the drawn callout. The board's strip and the home card read the last synced rates.
- «المزيد» offline: refund, and the void disabled «الإلغاء يحتاج اتصالًا»; a plan and the A5 print are left out (the drawing keeps the A5 print, which needs the server).
- «الحساب» offline: the chart is no reception desk, so the card keeps its last read with «دون اتصال · آخر مزامنة» and the drawn callout's first sentence («الدفع على هذا الجهاز يعمل» is left out: paying from the chart needs the connection), and its pay buttons wait. Its test (`a06o-balance.test.tsx`) was written with the code, not before it.

## Built differently (checkpoint 3)
- The journey (`e2e/tests/clinic-web-a06-offline.spec.ts`, seeded clinic 17) sells offline (new invoice, issue and pay in SYP, the «إيصال مؤقت» print with «دون اتصال ·»), pays an invoice offline that the second desk paid online meanwhile, syncs, checks «أرقام صارت نهائية · 3» and «دُفعت مرتين · 1», reprints a receipt with its final number and refunds the excess from credit. The payment in two currencies and the offline refund stay with the page tests (`a06o-pay`), which cover them; the journey keeps one tender to stay short.
- Screenshots against the drawings (`a06-home-offline`, `a06-pay-offline`, `a06-after-sync-results`, light and dark): the rate card's offline callout, the drawer tile «دون اتصال · مفتوح منذ … · العمل دون اتصال», the pay dialog's «يُحفظ على هذا الجهاز» callout and the after-sync groups match `A06Rates`, `A06Pay` and `A06Sync` in content and order; differences are those listed above (no other device's amount on «دُفعت مرتين», «فاتورة جديدة» in the due list's head).

## Review (2026-12-15)
- Fixed (reviewer B1 = security 1): a payment whose answer was lost is kept with its command when the device then goes offline, from «قبض» or «حفظ دون اتصال» (shown offline too).
- Fixed (reviewer B2 = security 2): an offline cash refund above what the invoice holds as paid is refused («المبلغ أكبر مما دُفع»), nothing queued.
- Fixed (security 3): a kept payment saved on the device is worked out from the request it sent (tenders, change, residue, credit, overrides), not from the fields as they are now.
- Fixed (security 4): sign-out counts the billing rows not yet reviewed; a double payment and a billing conflict hold it as A-05's conflicts do.
- Fixed (reviewer S1 = security 5): a store from before the upgrade is trimmed with the rows it has and always closed.
- Fixed (L1, L2, L4, L5): «فتح صندوقي» disabled offline; a device draft stays the device's when the connection returns; `invoice_voided_online` offers «فتح صندوقي»; the contract note is no longer read as a table row. The rates row has its own key (S3, part).
- Deferred to `docs/backlog.md` (From A-06-13): S2, S3 (rest), L3, security 6 and 7.
- Tests for the fixes: `a06o-review.test.tsx` (written after the review; red on the code before the fixes for B1 and B2).

## Stopped at
2026-12-15: merged ([#285](https://github.com/HussienALfajer/shifa/pull/285)).

## Locked test changes
- `packages/money/test/invoice.test.ts` (2026-12-15, OD-148): the 10% discount on 2,226.25 SYP leaves 2,003.63, not 2,003.62 (222.625 is cut half-even to 222.62, the server's rule); and the one-rate table typed without `undefined` (`exactOptionalPropertyTypes`). The test's own arithmetic was wrong; the code is the server's, unchanged.
- `packages/web-shell/test/a06o-pay.test.tsx` (2026-12-15, OD-148): the refund case seeds the store before the page opens, so the device pulls `/offline/changes` since its cursor, not the snapshot: `opened()` now waits for either pull. Its cashier is given `billing.refund` (`cashBench(['billing.refund'])`): the receptionist fixture has no refund permission, so the dialog rightly refused. Both were fixture mistakes; no assertion changed.
- `packages/web-shell/test/a06o-after-sync.test.tsx` (2026-12-15, OD-148): its row helper looked for `<li>`; RecordList's rows are `role="listitem"`. The selector changed; no assertion changed.
- `packages/web-shell/test/a06o-screens.test.tsx` (2026-12-15, OD-148): the «المزيد» case opened an unpaid invoice, which has nothing to refund; it now seeds a partly paid one. The bench's `/queue/today` answer (support file) became a whole `QueueToday` so the board renders. No assertion changed.

## Evidence
- `pnpm verify` (2026-12-15, final tree): format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test PASS · "all green" (web-shell 160 files, 1,466 tests; API 2,103 tests with the DB suites).
- `pnpm verify:e2e` (same tree): e2e PASS, 90 journeys passed (6.4 min), `clinic-web-a06-offline.spec.ts` included · "all green".
- An earlier run failed two API commission tests after 18:00 UTC (the queue tests' moving zone was already tomorrow; the commission reads the clinic zone): the test now reads the join day in `DEFAULT_TIME_ZONE`. `e2e/CLAUDE.md` was trimmed to its 4 KiB budget.
- Isolation suite: no API, database or route change in this slice (the arithmetic moved to `@shifa/money` unchanged; the API re-exports it).
- Screenshots (`E2E_SHOTS`, outside the repo; light and dark): `a06-home-offline`, `a06-pay-offline`, `a06-after-sync-results`, compared with `A06Rates`, `A06Pay` and `A06Sync` (Built differently, checkpoint 3).
- Reviewer and security reviewer: see Review above; every blocking finding fixed, the rest in `docs/backlog.md` (From A-06-13).

## Notes for the next session
- A-06-08's plan (2026-12-14) adds conflict `session_closed` (OD-208: a late receipt on a session closed from another device, shown with the conflicts' row shape and «فتح صندوقي») and notice `service_inactive`; neither was drawn at A-06-01.
