# A-06-04b Invoices, discounts, numbering and void

Status: Done (#263, 2026-12-12) · Tier: T0 · Branch: `claude/adoring-cray-5ku6gq` (the cloud session's branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 11–14, 35–38, 33 (discount above limit, issued, voided) · Requirements: BIL-13 to BIL-17

## Goal
Reception opens an invoice from the queue card, appointment or chart with the visit type's service on it, in the service's currency, with discounts, and issues or voids it.

## Plan
1. Contracts — invoice, invoice lines, balance with equivalents, invoice print data.
2. Database — `invoice` and `invoice_line` with rate snapshot, base total, `lab_cost` and `version`; the yearly clinic sequence never reused (provisional numbers reserved for A-06-08).
3. API — invoice open/update/issue; invoice currency change while unpaid (a deposit locks it); discount limit (`billing.discount.above_limit`, reason codes); void with reason codes (`billing.void`; payments must be refunded or credited first, checked from A-06-07) and the replacement draft; `QueueEntry.invoice` on A-05's `GET /queue/today`; today's unpaid list; the invoice print data; the `billing.invoice` signal; moved from A-06-04a (OD-194): `GET /billing/services/frequent?doctorMemberId=&branchId=` (≤ 4 `BranchService`, the doctor's invoice lines of the last 30 days; improvement 6), and the counts A-06-04a answers 0 for: `Service.usedCount` (invoice lines naming the service) and `draftsAffected` (today's drafts with it, gap 47).
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Split from the planned A-06-04 at A-06-01 checkpoint 3 (owner, 2026-12-11); the price list is A-06-04a. The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: API tests of invoice currency and snapshot, discounts and their permission, states, the 409 on a stale version, void and its replacement, numbering without reuse under concurrency; the frequent services, `usedCount` and `draftsAffected` (OD-194); doctor sees own patients only; isolation cases; audit rows with codes only.
Estimated hand-written lines: ~3,100 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الفاتورة» (every row except «أضف خدمة», which is A-06-04a; the frequent chips moved here from A-06-04a, OD-194), the void rows of «التقسيط والاسترداد والإلغاء», «بانتظار الدفع اليوم», the invoice A5 print data, `QueueEntry.invoice` (analysis 2, item 1).
- Spec criteria added: 35 (gaps 8, 9, 11), 36 (gap 10, void reason codes), 37 (gap 12), 38 (improvements 5–7); improvement 12 (the replacement draft); the lab cost per line (gap 61) used by A-06-07's commission.
- Components: none.

## Built (2026-12-12)
- Contracts: `billing-invoices.ts` (the `Invoice`, its lines, totals with `baseTotal`, equivalents, void result, today's unpaid list, `QueueEntryInvoice`, `InvoicePrint`), `billing-invoice-routes.ts` (ten routes), eight error codes (`not_draft`, `currency_locked`, `no_rate_today`, `discount_above_limit`, `empty_invoice`, `has_payments`, `own_line`, `voided`) with their figures, the `billing.invoice` signal, `QueueEntry.invoice`. Money shapes moved to `money-shapes.ts` and some error shapes to `error-shapes.ts` (no import cycle, under 400 lines).
- Database: `invoice`, `invoice_line` (price, rate and lab cost snapshot per line), `invoice_counter` (one row per clinic and year), `billing_command` (kept command ids); FORCE RLS, pinned grants, isolation cases; audit events `billing.invoice_issued`, `billing.invoice_voided`, `billing.discount_above_limit`, `billing.lab_cost_set` (codes only).
- API: `BillingInvoicesService` (open, read, update, currency, issue), `BillingInvoiceActionsService` (void, lab cost, unpaid today, print), `GET /billing/services/frequent`, `Service.usedCount` and `draftsAffected`, `QueueEntry.invoice` on `GET /queue/today` (members holding `billing.view` in the branch).

## Decisions taken in the build
1. A doctor's "own patients" for invoices are the charts whose treating doctors list them (A-03), whatever "my patients only" is set to; anything else answers 404.
2. The invoice-level discount's reason travels as top-level `discountReasonCode` (request and `Invoice`), not `discount.reasonCode`: the contract row is updated.
3. «بانتظار الدفع اليوم» lists today's drafts as well as issued and partly paid invoices, with `state`: the contract row is updated.
4. The discount measured against the clinic's limit is the largest of each line's own share and the whole invoice's share; the approver is kept, and issue checks the limit again.
5. A draft can be voided too (it frees its appointment for a new draft); a voided invoice keeps its number.
6. The base currency locks at the first issue (criterion 3); the setup row lock also serialises numbering, so numbers follow one another under concurrent issues.
7. Equivalents leave out currencies with no rate today; `baseTotal` is null without a rate.
8. `billing_command` is separate from A-05's `queue_command`; A-06-08 brings one command id space for the offline outbox. `device_required` (OD-180) is not checked on billing writes yet: A-06-08 adds it with the outbox.
9. `usedCount` and the frequent services count every invoice line naming the service (a voided invoice's too, as the plan words it); `draftsAffected` counts the drafts still open, of any day (a superset of «today's drafts»).
10. `plan` on `Invoice` and `InvoicePrint` is `InvoicePlanRef` (`{ id }`) nullable, always null until A-06-07, which extends it: a property typed only `null` is dropped by the generated TypeScript client's error types.
11. From the backlog addressed to this slice: the first issue stores the base it locks in `billing_setup.locked_base` (the guard refuses moving it; `billingValues()` reads it once set; A-06-02 security review N2), and both `price_minor` columns are capped at fifteen digits (A-06-04a security review N1): migrations `20261212185211_a06_base_lock` and `20261212185215_a06_base_lock_guard`.
12. Review fixes (`invoice-checks.ts`):
    - the discount share is measured exactly (decimal, before rounding to minor units), rounded to six places, so a discount at the limit stays within it after conversion;
    - the invoice stores `discount_pct`, and issue checks the stored share against the limit and its approver without repricing;
    - a currency change moves lab costs and an amount discount into the new currency;
    - every draft lab-cost change writes `billing.lab_cost_set`, and only when the approval is new or changed;
    - a doctor may not set, change, clear or drop the lab cost of their own line;
    - duplicate line ids answer 400.
13. A doctor limited to own patients opens invoices only in their own name, and an appointment's invoice names the appointment's doctor. The frequent services of another doctor answer an empty list to such a doctor.
14. Voiding with reopen also requires `billing.charge`; the replacement keeps the discount share.
15. The `billing.invoice` signal carries `appointmentId`, so the queue board refetches the card when an invoice changes: the contract row is updated.
16. Database guards (migration `20261212203251_a06_invoice_guard`):
    - an invoice's state never goes back, and a voided invoice stays voided;
    - the number is written once;
    - an issued invoice keeps its currency and totals;
    - the lines of an issued invoice change only in `lab_cost_minor`.
    `invoice_counter` gets a uuid key with a unique `(tenant_id, year)` (project rule: uuid keys only; migration `20261212202916_a06_invoice_review`).

17. Re-review fixes:
    - a currency change keeps an amount discount's measured share, since rounding the moved amount to whole minor units could nudge it past the limit (`invoices-currency-discount.test.ts`);
    - void-with-reopen stores the share measured at today's rates.
18. A merge moves the other chart's invoices to the kept chart (merge step of `invoice_patient_fk`, A-03 criterion 8; without it the API refuses to start). The offline snapshot and changes carry `QueueEntry.invoice` as the board does (`queue/card-invoices.ts`).

## Locked test changes
- `invoices-reads.test.ts`, the queue card's invoice: the visit is booked on the other doctor. The file's earlier visits fill the doctor's five shown «لم يصل» entries (A-05's `NOT_ARRIVED_SHOWN`), so the sixth was never on the card; the assertions are unchanged.
- `invoices.test.ts`: the signal assertion adds `appointmentId` (review B4). A lab-cost audit assertion was added (review B3), plus a new test that a line's lab cost moves into the new currency (review B2). Assertions were only added.
- `invoices-discounts.test.ts`: new test that a discount at the limit stays within it through rounding and conversion (review B1). Assertions were only added.

## Stopped at
Built, reviewed and verified; the PR is open.

## Evidence
- `pnpm verify` (fast, affected) on the final tree: `all green`. Steps: format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test (646 s).
- Targeted runs:
  - billing, queue, offline, patients, support access, contract and architecture suites: 434 passed;
  - `packages/db` architecture, isolation, privileges and schema keys: 211 passed;
  - drift: clean.
- First `verify` (before the re-review fixes) failed 5 tests outside billing; all are fixed:
  - the merge step of `invoice_patient_fk`;
  - the offline cards' invoice;
  - the OpenAPI production routes;
  - the support-matrix samples.
- No screens in this slice (API only).
- Reviewer and security-reviewer findings fixed:
  - reviewer B1–B4, N1, N3, N4, N5, N9;
  - security B1, N2, N3, N4, N5, N8, N9;
  - re-review: the amount discount across a currency change, and the void-reopen share.
  Deferred to `docs/backlog.md`, «From A-06-04b»: concurrent open, cross-branch balances (owner question), overflow caps, zero-total paid, the queue card for a doctor who is also an assistant, offline invoice changes, untested guards, test gaps.

## Notes for the next session
None.
