# B-02-08 Screens: «تم اليوم», installments, account, stopping, review

Status: Done · Tier: T0 (money on screen) · PR: auto-merge · Branch: the thread's
Specs: [B-02b](../specs/dental/B-02b-charging-and-installments.md), all criteria on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-08 · Requirements: DEN-31, DEN-32
Needs: B-02-03, B-02-07.

## Goal
The clinic sees what each plan costs, what is done and what is left, and ends every disagreement between chart and invoice.

## Plan
1. «تم اليوم» with its price in every case; the invoice of the visit; undo.
2. «اتفاق تقسيط»; the plan's account; the overdue mark.
3. Stopping with before and after; the invoice with its reduction.
4. «حسابات تحتاج مراجعة».

Tests written first: journeys: done to paid, agreement to second installment, stopping with money back and with credit, a payment during a stop, each end of the review list; no prices for who may not see them.
Estimated hand-written lines: ~6,500.
Reviewers: `reviewer`, `critic`.

## From B-02-03
- `stop-dialog.tsx` stops a whole plan or the ticked treatments and says that no invoice changes: that line goes once something is charged. What the patient refused is not listed.
- Totals of a plan are drawn in `sums.tsx` (`PlanTotals`), rows in `rows.tsx`; a treatment done says its day there already.
- `packages/dental-chart` lets an implant and a bridge be planned for one gap: carrying one out ends the plan of the other, and an undo brings both back.

## From B-02-07
- Send `ask: true` only from an online screen that can show the question; a queue sends the same command without it. The answers of `needs_charge` go back with the **same** `commandId`. `treatments[]` lists what fits, those of a plan first; no amounts without `billing.view`.
- `charges[]` is a list: a command may end two treatments, and units above an agreement's come as a line of their own.
- A line with `treatment` in the invoice drawer: its count, price and currency are fixed, a plan's discount too (409 `line_of_plan`). A new line in another currency than the draft goes to the visit's draft of that currency, which the answer does not show: read the visit's invoices again.
- What is owed is `due` and `totals.balance`; `totals.total` stays as it was issued. `reductions[]` has the lines, the reason and where the excess went; `InvoicePrint.reduced` is not on the A5 page yet, so its sums do not explain a reduced invoice: draw it with this slice. A reduced invoice is not voided (`has_reductions`).
- Offer the stop by `allowed`: `stop` for what is on no invoice (the dentist's route), `reduce` for the preview and the stop of this slice. Send `versions` back as the preview gave them; `excessAs` is null when there was no `excess`.
- A review ended with `charge` sends the `currency` its price was typed in, as the row or the service says it: when the service has another by then, 409 `stale`, and the list is read again.
- Work corrected on the chart is charged as what it became, so a `change` can answer `needs_charge` too, and `charges[]` can hold a `line_removed` with an `added`. The service of the visit's own type issued before the work waits for reception (`waits_for_review`) instead of being charged twice.
- The plan's account sums everything of the plan, but lists only the invoices the member may read: fewer invoices than the sums say is right.
- An agreement, a stop and a review's end answer 403 `device_required` to a reception session without its device, like a payment.
- `GET /billing/reviews` is `background`: polling it does not keep a session open. `count` may be more than the rows (200).
- Already in the web, only to keep it building: «تخفيض فاتورة» among the patient's movements, `due` in the plan dialog's sums, and the two new refusals of a tooth command said as «تعذّر تسجيله».

## From B-02-05
- **Reception reads a plan in `desk-plans.tsx`,** not in `plan-view.tsx`: `DeskSums` holds its acts, and «اتفاق تقسيط» of the drawings `desk*` belongs there beside «احجز من الخطة». `useDeskPlans()` (`use-desk.ts`) is its one read.
- **Who may act on a plan is asked of the plan's own branch:** `answersPlansOf()` and `booksPlansOf()` in `book-from-plan.tsx`. The session's permissions are those of the branch the member works in, and the server refuses the rest.
- **`usePlanWords(patient)`** gives every text of `dentalPlans` the patient's `sex`: write a text that names them with `{sex, select, …}`.
- «في تطبيق المريض» is `app-card.tsx`; the journey's plan on the real server is `offerPlan()` in `e2e/scripts/seed-plan.ts`.

## Decisions
«تم اليوم» and the visit's account:
- **The question is asked of one work at a time,** over the open visit, and only what an online screen marks: work of a queue, or what was undone before its question came, is never asked about and goes to the review list.
- **The service chosen last comes first,** kept on the device for each branch, as ids of the clinic's list alone.
- **More or fewer units** say the new sum before it is charged; with a discount no sum is guessed, the server's stands.
- **When a visit has an issued invoice beside a draft, each line says which it is on.** Green is only for what was added just now.
- **`needs_consent_answer`** is sent again without `ask` until its question is built (B-02-10): recorded, with the consent as it stands.

The agreement, the account and stopping:
- **They are views inside the plan,** without addresses of their own, in the dentist's plan and in reception's. At reception the stop is in the account alone.
- An agreement has at most 24 installments, as drawn (the contract takes 60). The down payment proposed is an installment with the remainder.
- **The account keeps an invoice that a stop reduced to nothing,** says the patient's credit in the clinic (`PlanAccount.patientCredit`), what is accepted and on no invoice yet, and when invoices of another branch are left out of the list.
- **After a clash the old amounts stay** until «اعرض المبالغ الجديدة», and what to do with an excess is asked again when the excess changed.
- The reasons offered follow the patient's sex.
- **What is late** stands with the alerts of the chart, and at reception in the patient's header without an amount.

The invoice:
- **The page of a reduced invoice, on screen and on A5, says each reduction,** and its remaining sum is of what is due. A reduction is named by its short number. The currency of a draft with a treatment cannot be changed.
- **A line names its teeth** (`InvoiceLine.teeth`), as drawn. That is the patient's record: the first opening of such an invoice each day writes `dental.chart_viewed` (`part: invoice`), and a reception device keeps its invoices for the offline day without them ([OD-346](../open-decisions.md)).

«حسابات تحتاج مراجعة»:
- It is a tab of «الحسابات», only where the clinic has the dental pack. A row with no known price is «بلا سعر» whatever brought it there.
- **What it may be charged as comes from the server,** `GET /billing/reviews/:id/prices`, counted by the unit of each treatment as the charge is, in the branch where the work was done: the screen's own count was wrong for a bridge.
- **An end is of what was shown:** `units` and `excess` go with it, and 409 `stale` when either is another by now.

Server, added here without a table: the route above, `InvoiceLine.teeth`, `EndReviewRequest.units` and `.excess`, `PlanAccount.patientCredit`.

After the audit of B-02 (2026-12-30):
- **The plan is read again when an invoice opened from it closes:** one that was voided there left its treatments "on an invoice", and the next agreement passed over them without a word.
- **The answer to a plan leaves out what is on an invoice,** and every way of a place that is settled; `item_charged` has its own sentence.
- **A stop says of an appointment booked for what leaves that it stands** (the audit of B-02): on the stop page, in the dialog of a stop without an invoice, and after it. It is cancelled by hand, as when a patient takes a treatment back. Not in the drawing.
- **Without a registered device** an agreement, a stop or a review's end binds the one kept in the browser and is sent again; with none, the refusal says to open «الدور اليوم», which asks for it.
- **Under «سبب آخر» the stop page says who reads the reason,** where the invoice is reduced: it is printed on the invoice. The offline copy of a reception computer has none of it ([OD-346](../open-decisions.md)). Not in the drawing.

## Locked test changes
Own tests before they passed: wording alone, after the two rounds of the `critic`. Older ones:
- `packages/web-shell/test/b01-teeth-visit.test.tsx`: the line of the visit names the treatment («تم اليوم: السن 46، معالجة لبّية.»).
- `e2e/tests/clinic-web-b01-teeth.spec.ts`: one line on a sentence that is no longer shown. `clinic-web-b02-plans.spec.ts`: the reason of a stop in the patient's sex.
- `apps/api/test/dental-plans/account.test.ts`: the account has `patientCredit`. `reviews.test.ts`: the place of a filling is named. `stop.test.ts`: an addition.
- Fixtures and lists that follow the contract: `a06-invoice-support.ts`, `b02-plans-book.ts`, `a13-routes.test.ts`, `b02-contract.test.ts`, the lists of routes, paths and table reads.

## Evidence
- Screens on a fake server that keeps the contract's rules: `packages/web-shell/test/b02-charging-*`, `b02-reviews`. The server: `apps/api/test/dental-plans/review-prices.test.ts` and the folder beside it.
- The journey on the real server and database, `e2e/tests/clinic-web-b02-charging.spec.ts`, ten steps with axe, light, dark and at a phone's width: done to paid, agreement to second installment, a payment during a stop, money back, credit, every end of the review list, no prices for an assistant.
- `reviewer` on `f18547ee` and again on the fixes (`d1f55a62`): the second look found nothing above low; two of three are fixed, the third is in the backlog.
- `critic`, two rounds on the journey's screens. Dropped: the title over an empty review list, which is the approved drawing's.
- `security-reviewer` on `d1f55a62`: three medium, all fixed with a test (a price typed for one unit charged for two; teeth readable without a trace; teeth in reception's unencrypted offline day), three low (two fixed, one in the backlog).
- Compared with `design/screens/dental-plans/*.webp`; differences are under Decisions.
- Not seen here: a real tablet, a real phone, a real printer, a clinic with hundreds of rows to review.

## Stopped at
Merged with this line. Next: B-02-10; hints stand in its file, what was left in `docs/backlog/from-B-02-08.md`.
