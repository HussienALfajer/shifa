# A-06-08 Offline cash on A-05's outbox

Status: Planned · Tier: T0 · Branch: `feat/A-06-08-offline-cash-and-sync`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 27, 28 and the edge case of two devices paying one invoice · Requirements: SCH-31

## Goal
On a reception device offline, a member with an open session issues invoices and takes receipts and refunds at the last synced rate; at sync numbers become final and remaps are listed.

## Plan
1. Contracts — snapshot additions (today's branch prices, rates with their time, own session without its expected balance), offline billing commands and results.
2. Database — provisional numbers and remaps on invoices and receipts; command results stored as in A-05-09.
3. API — A-05's snapshot and changes feed extended; offline commands (`issue_invoice`, `pay`, `deposit`, `refund`) on the A-05-09 cores with replay, savepoints and the device as lock; the stored rate kept; final numbers; a double payment turned to credit and listed; online-only actions refused with their code.
4. Web — none (A-06-13).
5. Flutter — none.
6. End-to-end — the S1 offline suite extended server-side with sale, refund, double payment and remaps.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: offline command tests (replay, order, conflicts never dropped, stored rate kept, remaps, double payment to credit); online-only refusals; isolation cases.
Estimated hand-written lines: ~4,000 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): the snapshot's `billing` block (rates with `syncedAt`, today's branch prices, context, own session without `expected`, `drawerCash` kept on the device, provisional counters, credit), changes for billing entities, the commands `issue_invoice`, `pay`, `deposit`, `refund` with their remaps (`invoiceNumber`, `receiptNumber`), conflicts (`refund_exceeds_paid`, `invoice_voided_online`) and notices (`overpaid_to_credit`, `allocated_oldest`, `rate_superseded`); a payment after an offline invoice refers to the invoice's command as A-05's `patientRef`.
- Spec criteria added and changed: 27 (provisional numbers as words, «فاتورة مؤقتة 12»), 48 (gaps 37–39).
- `invoice_voided_online` was not drawn; its row uses the drawn conflicts' shape (the payment kept as credit). Told to the owner at A-06-01's close.
- Components: none.

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
