# B-02-07 API: done and charged, agreements, reductions, review

Status: Done · Tier: T0 (money, clinical records) · PR: auto-merge · Branch: the thread's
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
- `dental_done`: one row per command and part (a command may carry out more than one treatment): visit, command, doer (the visit's dentist), day, plan treatment or service or neither, units done and units planned, how it was charged (`added`, `in_agreement`, `free`, `waits_for_price`, `waits_for_review`), `undone_at`. Child `dental_done_record`: one row per chart record, `live`; unique (tenant, record) where live: the same work is never done twice.
- `dental_charge`: the link of a line to a treatment: plan treatment, done row, `by` (`visit`, `agreement`, `extra` for units above an agreement), units, invoice, line (deferrable foreign key: a draft's lines are rewritten with their ids; null exactly when it ended `undone`), `ended_at`, `ended_how` (`undone`, `voided`, `reduced`). Three unique indexes over live rows: one per plan treatment but `extra`, one per done row but `extra`, one per line. This is the guard of criterion 2.
- `dental_review`: cause, done row or charge, units, opened, ended (`charge`, `reduce`, `leave`, `gone`), by whom, reason. One open row per done row and per charge. `gone` only when the cause itself is gone (an undo, a void).

**Billing** gains: `invoice.reduced_minor` (`due` = total − reduced) with `invoice_reduction` and `invoice_reduction_line` (append-only, base worth kept); `invoice_line.treatment` (`plan`, `chair`: a line of a treatment, which billing refuses to move, reprice or convert with `line_of_plan` without knowing plans); `invoice_line_doctor` (append-only: from when a line's collections are of whom); `payment_allocation.doctor_member_id` (whom it counts for, null: the line's dentist) and `.reduction_id` (one of a pair of entries of criterion 21, on the receipt the money came with). One draft per visit (appointment) **and currency**: the two unique indexes gain `currency`. Whichever write opens the visit's first invoice also puts the appointment type's service on the draft of its own currency.

**What is done** is read from the mouth, not from the command: before and after each command the set of records that are `done_here` and not taken back or wrong. What joined it is done, what left it is undone. So undo, remove, `mark_wrong`, a changed status and an undone undo need no rules of their own. A planned record that another record carried out (`ended.how = done`) stands for its plan treatment too.

**Ports.** Clinical declares `TREATMENT_WORK_PORT`: `prepare` (after `holdMouth`, reads plans, prices, done rows), then a synchronous question for each command inside `decideAll` (a refusal, or an intent that later commands of the request see), then `write` after the events, in the same transaction. Billing declares `TREATMENT_LINES_PORT`: hold what an invoice's lines are of before a void, tell it of the void, name the plan behind an invoice. Neither imports `dental-plans`.

**Locks**, everywhere: command, chart, visit, mouth, plan, billing setup (of an agreement), invoices by id, cash session, credit. A void reads which charts its lines are of without a lock, holds them, then locks the invoice and checks again.

**Prices.** A plan's line is its unit price × count with one discount amount: own discount and part together, so the line is exactly the treatment's net. Another count takes the same share of the discount. Of a plan the clinic's limit was already asked: such a line counts at its net in the measure. A chair line has the day's list price. Neither is ever converted.

**A reduction** of units of lines, for each invoice in one transaction: a line loses its net (after the invoice's discount) by units, the last units taking the rest. Excess = paid − new due, given back first as a refund of A-06 in an exact mode: the invoice's `paid` falls by the excess exactly, the cash is in the invoice's currency down to its smallest note, what is below it being the rounding of the refund; when not even one note comes out, all of it becomes credit, and what is taken back is split by line and doctor as said, not by A-06's order; then the reduction; then what is still above a line's cost moves to the lines with room, oldest first, as pairs of allocations that sum to zero on their receipt; then the schedule loses its last rows (a shortened last installment is retired and written anew). Golden numbers are in the tests. The invoice guard lets `reduced_minor` rise only by a reduction row of this transaction.

**Reports.** A reduction is revenue `issued` of its day, negative, by the line's doctor and service. A pair of entries is `collected` of its day, both sides at what the receipt was worth, so its sum is zero in every currency. `collected` counts for `allocation.doctor_member_id`, else the line's. A statement takes the negative side as an adjustment of the month the money came in, with the rule of that day. Debts age by `due`. Every read of the reports that shares a receipt out leaves the pairs aside, so the month the money came in never changes.

**Review list.** A cause is written when it arises: by the write to the teeth (a record undone whose invoice is out, a charged record that ended as impossible), a void, or work nothing could charge. A list read computes nothing.

## Decisions
Taken without asking, on the owner's word of 2026-12-30 (full delegation for the rest of B-02); each can be changed later. A fresh agent read the design before the first line and had 15 findings; all were taken, and the Design above is what came of them.

**Done and charged**
- **A question is asked** (`needs_charge`) only with `ask`, when something priced fits and it is not one treatment of a plan with the count that was planned. Without `ask` one open treatment of a plan is charged at the count that was done; the rest waits: `waits_for_review`, or `waits_for_price` when nothing priced fits.
- **`ask` is not part of a command's fingerprint**, so a queue that sends the same command without it gets its first answer.
- **The write to the teeth never fails for billing.** An invoice of 50 lines, a price that is gone: the work is kept and goes to the review list. A currency switched off in the visit's branch does not stop a line in it, as the spec's edge cases say (corrected by the audit of 2026-12-30: this line said it did).
- **Undone first, then done**, inside one command. Work undone while its line is out on an issued invoice opens `not_done`; the same record done again takes that charge up, without a second line. Fewer units than an issued line holds: `not_done` for the missing ones. More: a new line, `extra`.
- **An agreement's treatment undone** keeps its line (it is paid ahead) and its collections go back to the plan's dentist from that moment.
- **The invoice's own discount** never reaches a line of a plan: its price was agreed.
- **A void with a new draft** leaves out what has an open `not_done`; a voided agreement's new draft carries no installments.

**Agreements, stopping, review**
- **`device_required`** (OD-180) holds for an agreement, a stop and the end of a review too: each writes money.
- **`PlanAction` gains `reduce`** beside `stop`: the dentist stops what is on no invoice; who holds `billing.void` stops what is on one. `DeskPlan` gains `version` and `allowed` (`agree`, `reduce`), so reception's screens need no second read.
- **More than 50 treatments of one currency** in an agreement answer 409 `invoice_full`: two agreements are written.
- **A reduced invoice is not voided** (409 `has_reductions`): its payments and reductions stand on it. The rest is taken off by another reduction.
- **A stop is confirmed on the versions the preview read.** A payment, a save or an `excessAs` that does not fit answers 409 `stale`, and nothing is written.
- **The stop and the review's end are commands of the clinical table** (kind `dental_plan`), as every write of a plan is; the refund inside a stop has an id made from the command's, so a repeat finds it.
- **A review ended with `charge`** is measured against the plan's terms, or the day's list: below it is a discount of the line under the clinic's limit, above it a higher unit price. With another service the units are counted again by that service.
- **A review ended with `leave`** says that chart and invoice may differ: a tooth that can no longer take the treatment does not open it again.
- **The body of a review's end is one object with a field per `how`**, not a union: the Dart generator models none (as `OfflineChange`).
- **The list is audited** once a day for each chart and member (`dental.chart_viewed`, part `reviews`); a support session and a clinic without the pack read it with nothing allowed.

**Reports and statements**
- **A reduction is revenue of its own day**, negative, by the line's doctor and service, at the rate of the issue: «الصادر» of the month of the issue stays.
- **What moved between lines** is `collected` of the reduction's day for both lines. Its two sides are worth the same in every currency. Its sum is zero, so the reconciliation does not know it.
- **In a statement** the side that lost is an adjustment «تخفيض فاتورة» of the month the money came in, at that month's rule; the side that gained is an ordinary line of the month.
- **The lab cost of a reduced line stays shared over the line as it was issued**: what is taken back is then exactly what was given, and no approved month changes. When the lab asked for less, reception changes the line's lab cost.
- **The book of invoices** in the clinic's export gains «التخفيض».

**Not raised yet:** `needs_consent_answer`; `consent` is always null (B-02-09).

**After the first review**
- **Corrected work** (another material, other surfaces, by a `change` and not by an undo) of no plan is charged as what it is now: the old line leaves or waits as `not_done`, the new one is asked about or waits. A plan's treatment stays that treatment; the dentist may say its count. A later work that takes a part of an older one corrects nothing. A correction taken back after the invoice went out leaves two rows to review, what was issued and what stands now, and charges nothing again.
- **The service of the visit's own type** is on the visit's invoices once. Done as a treatment it takes the place of the type's line on a draft, with its lab cost; when that line is already issued, the first such work waits as `not_charged` instead of being charged twice.
- **Only who does the work gets the line.** A correction by another dentist takes nothing. From when: the device's time of the command, never later than the server's nor earlier than the opening of the visit. A payment recorded between the work and its late upload stays with the dentist it was recorded for.
- **Money given back by a named receipt** leaves first the dentist and the line that receipt was collected for, and only then the last collected.
- **An approved discount** is asked for again after a void with a new draft when it is a larger share of what is left.
- **A line that moves to the draft of its own currency** passes the same discount limit, reason and lab cost rules as one typed there, and finds a full draft full (`invoice_full`).
- **The lab cost reception wrote on a treatment's line** goes with the line that takes its place in the same command, in its currency. Without one, or without a rate, it is gone, which the audit log says as `billing.lab_cost_set` with `cleared`: a dentist's work is not refused for it, and does not drop it unseen.
- **The plan's account** sums the plan's own lines wherever they are, and lists only the invoices the member may read; what is late is said of those alone.
- **A row of the review list** is of the branch where the work was done, not of the plan's. Its `charge` carries `currency`; when the price's currency is another by then: 409 `stale`.

**Migrations.** Both expand, nothing is deleted or rewritten: `20261230044542_b02_charging` (four tables of the plans and two of a reduction, `invoice_line_doctor`, the columns above, the draft's indexes with `currency`) and `20261230044544_b02_charging_policies` (FORCE RLS, grants, guards). Two drafts of one visit are new to the code of before, which shows one of them: going back needs the second drafts issued or emptied first.

**Migrations of the audit of B-02 (2026-12-30).** Both expand: `20261230165818_b02_typed_lines` (`dental_done.typed_service_id`, `typed_units`, `typed_by_member_id`, empty) and `20261230165820_b02_typed_lines_grants` (the app may write them, the guard lets them move). Only the code goes back; older code leaves them as they are.

**Left out by the audit.** Work under an agreement whose service reception issued by hand in the visit before the agreement was made: both invoices charge it and no row is opened, since the review list has no row about a line without work. It is in the [backlog](../backlog/from-B-02-07.md).

## Locked test changes
Each part's tests were committed before its code. Changed after that:
- `charge-done.test.ts`, `charge-undo.test.ts`, `reviews.test.ts`: only how a refusal is read and a matcher typed, for the linter; every expectation stands.
- `account.test.ts`: the clock moves between the agreement and the visit's invoice. Written in the same frozen instant, their order was that of random ids, so the test failed one run in two.
- `stop-money.test.ts` had payments go to a drawer that gives nothing back; they go to the accountant's, who does. Its last line, that what was given back is not negative, now says that it is all that was paid.
- After the review, with the contract: `reviews.test.ts` sends the price's `currency`; `reports/statement-math.test.ts` names the doctor of what it gives back.

Older tests that follow the contract or the new rules:
- `clinical/services.test.ts`, `clinical/services-invoices.test.ts`: one draft for each currency (criterion 3). The lines of a voided invoice no longer join a later draft of another currency, converted: they open a draft of their own currency, unconverted. The second service of a test is one of the draft's currency.
- `clinical/teeth-merge.test.ts`, `clinical/teeth-write.test.ts`: an answer has `charges`.
- `home/background.test.ts`: the review list is asked again by itself.
- `packages/db`: `dental-plan-guards.test.ts`: a treatment may be done without a recorded yes («أُنجز دون قبول مسجّل»), where the guard refused it; the reviewed lists of grants gain `installment_plan.paid_before_minor` (a reduction lowers it, and a trigger refuses every other change).
- The lists of routes, tables and paths.

## Evidence
- Tests on a real database, by criterion: `apps/api/test/dental-plans/` `charge-done`, `charge-undo`, `charge-corrections` (1 to 8, 11), `agreement`, `agreement-sums`, `whose-money` (9, 12 to 15), `account`, `account-cases` (16), `stop`, `stop-money` (17 to 21, a seeded source), `reviews`; `apps/api/test/reports/` `reductions`, `shared-line` (14, 21, 22); the guards in `packages/db/test/dental-charge-guards.test.ts`.
- `reviewer`, three of them with a part each, and `security-reviewer` at `8fb38c0f`: about 25 findings. Two blocked the merge (the type's own service charged twice; two emptied drafts of a visit ended a command with an error), one security finding was high (a line moved to another currency's draft passed no discount limit). They found no way for a stop to make or lose money, and tenants, routes, device, support sessions and audit rows right. All are fixed in `fe4bc7d4`, each with a test but the lock order of a save.
- Second look at `fe4bc7d4` by `reviewer`: 21 of its findings closed. One new and blocking: a filling over a part of an older one made that one count as corrected, and charged it again. One medium: a moved line's lab cost in the wrong currency on an emptied draft. Two low.
- Second look by `security-reviewer`: the six closed, but for how the review list is read (backlog). Two medium: the same lab cost, and a lab cost that went without a trace when its line left the draft. Two low: a device's time from before the visit, and a moved line over the 50 of a draft. All are fixed in `f570e221`, each with a test but the last.
- Not checked: a real tablet, since no screen shows any of it yet (B-02-08); a load of many clinics. The review list reads every open row of its branches before it cuts to 200 ([backlog](../backlog/from-B-02-07.md)).

## Stopped at
Merged with this line. Next: B-02-08 (its screens) and B-02-09 (consents, the server); hints for both stand in their files, what was left in `docs/backlog/from-B-02-07.md`.
