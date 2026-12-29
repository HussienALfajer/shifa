# B-02-07 API: done and charged, agreements, reductions, review

Status: Planned · Tier: T0 (money, clinical records) · PR: auto-merge · Branch: the thread's
Specs: [B-02b](../specs/dental/B-02b-charging-and-installments.md), all criteria · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-07 · Requirements: DEN-31, DEN-32, BIL-16
Needs: B-02-02.

## Goal
What is done is charged by itself and once; a plan can be paid by installments, and stopped without losing a payment.

## Plan
1. One draft per visit and currency (expand and contract); every command that ends `done_here` with its charge in one transaction, asked only with `ask`, both questions passing refusals, a guard that refuses a second line; undo; offline and late.
2. «اتفاق تقسيط»: invoices with A-06's plans; the share of another dentist.
3. `InvoiceReduction`: append-only, `due`, the cut of the schedule, excess as refund or credit, the pair of entries that moves what was collected.
4. «حسابات تحتاج مراجعة» with its ends; the plan's account; overdue on the patient's head.
5. A-12's reports and checks learn both.

Tests written first: today's screen, which sends no `ask`, still records everything; an offline queue is never refused for a charge; two currencies in one visit at the queue; the golden cases of the spec worked by hand; property tests: cash unchanged by a stop, allocations add up; the same command twice, two devices, offline; a payment during a stop; last month's report unchanged.
Estimated hand-written lines: ~8,000. Parts: charging and undo; agreements and account; reductions, review and reports.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
