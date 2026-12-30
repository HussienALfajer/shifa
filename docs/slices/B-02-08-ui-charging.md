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

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
