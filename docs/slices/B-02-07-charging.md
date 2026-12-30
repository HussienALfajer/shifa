# B-02-07 API: done and charged, agreements, reductions, review

Status: Building · Tier: T0 (money, clinical records) · PR: auto-merge · Branch: the thread's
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

## Design
**Three tables of the module `dental-plans`** (tenant tables, no patient column: they hang off the visit, the plan and the invoice, so a chart merge needs nothing).
- `dental_done`: one row per command that did work: visit, command, doer (the visit's dentist), day, plan treatment or service or neither, units done and units planned, how it was charged (`added`, `in_agreement`, `free`, `waits_for_price`, `waits_for_review`), `undone_at`. Child `dental_done_record`: one row per chart record, `live`; unique (tenant, record) where live: the same work is never done twice.
- `dental_charge`: the link of a line to a treatment: plan treatment, done row, `by` (`visit`, `agreement`, `extra` for units above an agreement), units, invoice, line (deferrable foreign key: a draft's lines are rewritten with their ids), `ended_at`, `ended_how` (`undone`, `voided`, `reduced`). Three unique indexes over live rows: one per plan treatment but `extra`, one per done row but `extra`, one per line. This is the guard of criterion 2.
- `dental_review`: cause, done row or charge, units, opened, ended (`charge`, `reduce`, `leave`, `gone`), by whom, reason. One open row per done row and per charge. `gone` only when the cause itself is gone (an undo, a void).

**Billing** gains: `invoice.reduced_minor` (`due` = total − reduced) with `invoice_reduction` and `invoice_reduction_line` (append-only, base worth kept); `invoice_line.treatment` (`plan`, `chair`: a line of a treatment, which billing refuses to move, reprice or convert with `line_of_plan` without knowing plans); `invoice_line_doctor` (append-only: from when a line's collections are of whom); `payment_allocation.doctor_member_id` (whom it counts for, null: the line's dentist) and `.reduction_id` (one of a pair of entries of criterion 21, on the receipt the money came with). One draft per visit (appointment) **and currency**: the two unique indexes gain `currency`.

**What is done** is read from the mouth, not from the command: before and after each command the set of records that are `done_here` and not taken back or wrong. What joined it is done, what left it is undone. So undo, remove, `mark_wrong`, a changed status and an undone undo need no rules of their own. A planned record that another record carried out (`ended.how = done`) stands for its plan treatment too.

**Ports.** Clinical declares `TREATMENT_WORK_PORT`: `prepare` (after `holdMouth`, reads plans, prices, done rows), then a synchronous question for each command inside `decideAll` (a refusal, or an intent that later commands of the request see), then `write` after the events, in the same transaction. Billing declares `TREATMENT_LINES_PORT`: hold what an invoice's lines are of before a void, tell it of the void, name the plan behind an invoice. Neither imports `dental-plans`.

**Locks**, everywhere: command, chart, visit, mouth, plan, invoices by id, billing setup. A void reads which charts its lines are of without a lock, holds them, then locks the invoice and checks again.

**Prices.** A plan's line is its unit price × count with one discount amount: own discount and part together, so the line is exactly the treatment's net. Another count takes the same share of the discount. Of a plan the clinic's limit was already asked: such a line counts at its net in the measure. A chair line has the day's list price. Neither is ever converted.

**A reduction** of units of lines, for each invoice in one transaction: a line loses its net (after the invoice's discount) by units, the last units taking the rest. Excess = paid − new due, given back first by A-06's refund (in the invoice's currency, or whole to credit), taken from the lines that hold more than they still cost; then the reduction; then what is still above a line's cost moves to the lines with room, oldest first, as pairs of allocations that sum to zero on their receipt; then the schedule loses its last rows. Golden numbers are in the tests. The invoice guard lets `reduced_minor` rise only by a reduction row of this transaction.

**Reports.** A reduction is revenue `issued` of its day, negative, by the line's doctor and service. A pair of entries is `collected` of its day, both sides at what the receipt was worth, so its sum is zero in every currency. `collected` counts for `allocation.doctor_member_id`, else the line's. A statement takes the negative side as an adjustment of the month the money came in, with the rule of that day. Debts age by `due`.

**Review list.** A cause is written when it arises: by the write to the teeth (a record undone whose invoice is out, a charged record that ended as impossible), a void, or work nothing could charge. A list read computes nothing.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
