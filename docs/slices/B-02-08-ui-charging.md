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
