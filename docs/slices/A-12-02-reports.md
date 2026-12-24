# A-12-02 The nine reports (API)

Status: Planned · Tier: T0 (money, tenancy/RLS, permissions, migration) · Branch: `feat/A-12-02-reports` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 1–15, 23–26, 42 (no chart read), 44, 48 (expenses' side), 51, 52, 55–57 · Requirements: BIL-36 to BIL-38, PLT-46 (view rights) · Decisions: ADR-0018, ADR-0047, ADR-0055, OD-09, OD-189, OD-264
Needs: nothing unmerged.

## Goal
The API answers every report with figures that never change afterwards, the rows behind each figure, and a reconciliation that proves the money adds up.

## Plan
**Part 1: before anything is summed.** The two backlog items: a negative allocation only on a refund (trigger, checked against existing rows first), an audit row with ids for a cashier's own allocation. Keys `reports.finance`, `reports.activity`; the shared `Filters` and `Report` contracts; periods and comparison as one tested function in the branch's zone.
**Part 2: money.** Conversion by the stored base equivalent, then the receive rate of the transaction's moment; a receipt's base value shared among its allocations exactly (one shared function: A-12-03 pays doctors by it); revenue with reconciliation, receivables, installments with the call log (one new tenant table), expenses, rounding and exchange gain, sessions; «غير محوّل».
**Part 3: activity and the home.** Appointments with weekday and lead time, new and returning patients, follow-ups (the read shared with A-09: look first whether A-09 already built it); `GET /reports` with the attention strip; rows with cursor; indexes for the year run.

Tests written first: the hand-computed sample month in three currencies; property test of shares and reconciliation on random receipts; a rate entered later changes nothing; day edges in the branch's zone; ageing 30/31, 60/61, 90/91; each figure equals its rows; reception without totals; doctor held to own patients; no clinical field in any answer; a call on a paid installment refused; isolation cases and permission matrix.
Estimated hand-written lines: ~7,500 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) owned by A-12-02, and its part of "Found in the existing API".

## Stopped at
Not started.

## Notes for the next session
None.
