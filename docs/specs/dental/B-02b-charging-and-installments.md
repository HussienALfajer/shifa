# Spec B-02b: charging what was done, and installments

Status: Approved (owner, 2026-12-29) · Date: 2026-12-29 · Risk tier: T0 (money, clinical records, RLS, permissions) · Owner: product owner
Second third of part B-02 of the [phase map](B-00-phase-map.md), after [B-02a](B-02a-treatments-and-plans.md). Builds on [A-06](../billing/A-06-billing-three-currencies.md) (invoices, payments, installments), [A-07](../clinical/A-07-visit-and-clinical-record.md) criterion 17 (the doctor's services on the invoice) and [B-01a](B-01a-dental-chart-recording.md) criterion 12 («تم اليوم»). Decisions: OD-336, OD-337, OD-338.

## Goal
What the dentist marks as done reaches the patient's account once, at the agreed price, without being typed again. A patient who pays in installments has the whole plan charged at the start.

Requirements: DEN-31, DEN-32, BIL-12 to BIL-14, BIL-17, BIL-21.

## User stories
- Dentist (طبيب الأسنان) → «تم اليوم» on the crown of 16 → reception sees 120 USD in «بانتظار الدفع اليوم».
- Receptionist (الاستقبال) → the patient wants to pay over six months → «اتفاق تقسيط» → down payment and six dates.
- Accountant (المحاسب) → the patient stops after two of five treatments → «إيقاف الخطة» → what was done stays owed, what was paid stays counted.

## Acceptance criteria
Treatment by treatment, the default (OD-336)
1. «تم اليوم» on a treatment of a plan marks the record done, the treatment done, and puts its line on the visit's draft invoice, in one transaction: all or nothing. The line has the plan's price, discount and currency, and the dentist who did it.
2. A treatment is charged once, however often the command is sent and whoever sends it. The database refuses a second live line for the same treatment.
3. One currency, one invoice (OD-337): the line goes on the visit's draft in its own currency; a second draft is opened for a second currency. A line of a plan is never converted: a draft that holds one refuses a change of its currency (A-06 37), and a reopened invoice or a service added later goes to the draft of its own currency. The visit type's service and the doctor's added services stay as in A-06 and A-07.
4. If the visit's invoice is already issued, a new draft is opened (as A-07 17).
5. Done without a recorded acceptance: a valid offer gives its price, otherwise the price list of that day; the treatment says «أُنجز دون قبول مسجّل».
6. Done without a plan (a filling decided in the chair): the treatment that fits is proposed with today's price and count, and the dentist confirms it, picks another or chooses «دون حساب». With none that fits, it goes on the list of criterion 9 as «علاج بلا سعر».
7. A count that differs from the plan (a bridge with one more unit) is shown before it is charged; an accepted price per unit holds. Under an agreement (12) the extra units are a new line, and missing ones are taken off as in criterion 17.
8. Undo, before the visit is signed: the line leaves the draft and the treatment is accepted again. If the invoice was issued meanwhile, the undo works on the chart, the line stays, and it goes on the list of criterion 9. A record ended as wrong in a later visit does the same.
9. **«حسابات تحتاج مراجعة»**, for `billing.charge`: a done treatment without a line, a line whose treatment is not done any more, a charged treatment that is no longer possible, a treatment without a price. Each row ends with one of: «أضف إلى الحساب» (a line tied to the treatment, at its agreed price or the one chosen, also after the visit was signed), «خفّض الفاتورة» (17), «أبقِ دون حساب» or «أبقِ كما هو» with a reason. Audited; no row vanishes by itself while its cause stands.
10. A dentist without `billing.view` marks things done as before and sees no price.

Weak connection
11. «تم اليوم» made offline (B-01a 19) charges when it arrives, on its visit, with the plan as it was accepted. If the treatment was charged, cancelled or changed meanwhile, the record is kept, nothing is charged twice, and it goes on the list of criterion 9.

«اتفاق تقسيط», the whole plan at once
12. On accepted treatments not yet charged, a member with `billing.charge` issues one invoice per currency with a line for each treatment, and A-06's installment plan on each: down payment and dated installments that add up to it (A-06 19, 43). No interest. There is no second kind of schedule.
13. With two currencies the dates are entered once and may differ after. Reminders and printing are A-06's and A-09's. An overdue installment shows on the patient's header to holders of `billing.view` (DEN-32).
14. A treatment charged this way charges nothing when it is done. Its share goes to the plan's dentist. When another dentist does it, that is kept as a dated record beside the line, and what is collected **from that day on** counts for them; what was collected before stays with the first. The line itself never changes, and no payment counts for two.
15. What is accepted later is not added to an issued invoice: it is charged when done, or in an agreement of its own.
16. The plan shows, per currency: agreed, done, charged, paid, left; and «مدفوع مقدمًا» for money taken for treatments not yet done.

Stopping
17. «إيقاف الخطة», or taking one treatment off, asks for a reason. What is not charged is cancelled at once. For what is charged and not done, «تخفيض الفاتورة» is written: a numbered, dated, append-only record on the issued invoice that names the lines, or units of a line, that are taken off. The invoice owes its total less its reductions. It keeps its number, its date and its payments, so no payment is moved or converted. This adds a second way to change an issued invoice beside the void of A-06 13; it takes off only a plan's treatments that were not done.
18. If more was paid than what stays, the excess is refunded as A-06 20 (`billing.refund`) or kept as credit as A-06 18; it is chosen before confirming, and both happen in one act. A page shows before and after per currency.
19. The schedule: rows are taken off from the last one back until it adds up again; dates and what is overdue stay as they were.
20. A done treatment cannot be taken off this way.
21. What had been collected on the lines taken off goes to the lines that stay, oldest first, as a dated pair of entries that adds up to zero. The doctors' shares follow from that day; an approved statement never changes and the difference enters the next one as «تسوية».

In the reports of A-12
22. An agreement counts as revenue when issued, and its screen says so. A reduction lowers revenue on its own day, by doctor and service, never in the past month. Receivables age from the invoice's date less the reductions. The entries of 21 change collections by doctor and service, never their sum. A-12's checks learn the reduction and these entries. The patient's balance names the plan behind an invoice.

## Edge cases
- Reception takes a treatment's line off a draft: it says that the treatment stays done and uncharged, and it goes on the list of criterion 9.
- A discount above the limit was approved in the plan: the invoice carries that approval and does not ask again.
- No rate today: a plan's line needs none, being in its own currency; paying in another one is A-06's rule.
- The plan was agreed in one branch and done in another: the line goes to the branch of the visit at the agreed price.
- Two people stop and pay at the same time: one wins, the other gets 409 and the page again.
- The price is zero: the line is written, the invoice shows it, nothing is owed.

## Permissions
No new key. Done: B-01a's rules. Agreement: `billing.charge`. The list of criterion 9: `billing.charge`. A reduction: `billing.void`, and `billing.refund` for money back (both off for reception and dentists by default; the owner and the accountant have them, with `dental.plans.view`). An assistant who records (`dental.chart.assist`) charges by «تم اليوم» like the dentist, under the dentist's name, and sees no prices.

## Money, abuse and privacy
Append-only money, no floats, no hard delete, as A-06. Nothing is taken off quietly (criterion 9). Audit rows for agreement, stop, reduction, «دون حساب» and a changed count: ids and codes, no names, teeth or amounts. Tables: `tenant_id`, FORCE RLS, isolation case, export. Synthetic data only.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4, 7 | API tests: one line, its price after a change of the list, two currencies give two drafts, an issued invoice; a failure at each step leaves neither record nor line |
| 2, 11 | The same command twice, two devices at once, offline then online; the database guard tried directly |
| 5, 6, 9, 10 | API tests of each case, every row of the list with each of its ends; route matrix for prices |
| 8 | API tests: undo on a draft and after issue, wrong record later |
| 12–16 | API tests; property test: lines, discounts and installments add up in each currency; two dentists before and after an approved month |
| 17–21 | Golden cases worked by hand: stop after two of five, paid less, exactly, more, in three currencies, with an overdue installment; property test: the cash taken is the same before and after, and allocations add up to what was paid |
| 22 | A-12's own tests with an agreement and a reduction added; last month's report is the same after a reduction this month |
| Screens | Drawings and contract approved; contract tests; browser journeys: done to paid, agreement to second installment, stopping |

## Screens (clinic web; laptop, 10-inch tablet)
- **«تم اليوم»** with its price: from the plan, without a plan, several fits, none, count changed, «دون حساب», no prices shown.
- **«اتفاق تقسيط»**: one currency, two, does not add up, done.
- **The plan's account**: the amounts of criterion 16.
- **Stopping**: reason, before and after, money back or credit, no permission.
- **«حسابات تحتاج مراجعة»**: each kind of row, its ends, empty.
- **Invoice and balance**: the plan's name on A-06's screens.

## Out of scope
Lab cost from the case (B-04); a doctor's share by production; charging by stages of one treatment (a deposit serves meanwhile); interest and late fees; installments in the patient's app.

## Decisions taken by Claude
A treatment is charged when finished, not when begun. A reduction instead of void and replace: the built rules refuse to void a paid invoice or move its payments, and a replacement would restart the age of the debt. When another dentist finishes an agreed treatment, the share changes hands from that day on (criterion 14); told to the owner with this spec. The one-draft-per-visit rule of A-06 becomes one per visit and currency.

## Open questions
None.
