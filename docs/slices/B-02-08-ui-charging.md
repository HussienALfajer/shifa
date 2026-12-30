# B-02-08 Screens: «تم اليوم», installments, account, stopping, review

Status: Planned · Tier: T0 (money on screen) · PR: auto-merge · Branch: the thread's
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
None yet.

## Locked test changes
None.

## Stopped at
Not started.
