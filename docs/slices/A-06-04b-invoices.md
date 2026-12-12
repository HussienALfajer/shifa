# A-06-04b Invoices, discounts, numbering and void

Status: Planned · Tier: T0 · Branch: `feat/A-06-04b-invoices`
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

## Stopped at
Planned 2026-12-11; waits for A-06-04a.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
