# A-12-02 The nine reports (API)

Status: Done (#333, 2026-12-24) · Tier: T0 (money, tenancy/RLS, permissions, migration) · Branch: `feat/A-12-02-reports` (a project thread uses its own)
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

## What was built
- **Migrations** (kind: expand): `20261224120554_a12_installment_calls` (table `installment_call`, indexes the reports read by) and `20261224120556_a12_installment_call_policies` (RLS, grants, append-only, the trigger that ties a negative allocation to a refund). Rollback: drop the trigger, the table and the indexes; no existing column changes.
- **API** in `apps/api/src/modules/reports/`: `GET /reports`, `GET /reports/:key`, `GET /reports/:key/rows`, `POST /reports/installments/:installmentId/calls`. A report is a list of dated events summed one way (`events.ts`), so figures, groups, series and rows cannot disagree.
- **Conversion**: base value × the receive rate in force at that moment in that branch, rounded once per event; without a rate the amount stays out of every total (`unconverted`).
- **Shares**: one rule, `shares.ts`, in SQL and TypeScript; `collectedCtes()` in `revenue-events.ts` gives each allocation its base value (A-12-03 pays doctors by it).
- **Follow-ups nobody booked**: `modules/clinical/unbooked-follow-ups.ts`, shared with A-09-03. Today only an applied plan bundle keeps the date; the interval a doctor picks in the visit is lost when nothing is booked, until A-09-03 stores it and adds it there.
- Changes to the contract's shapes: "As built in A-12-02" in the [screen contract](../specs/reporting/A-12-screen-contract.md).

## Evidence
| Criteria | Tests (`apps/api/test/reports/` unless named) |
|---|---|
| 1, 5, 6 | `periods.test.ts`, `sample-month.test.ts`, `access.test.ts` |
| 2, 3, 4 | `rate-series.test.ts`, `sample-month.test.ts` |
| 7 | `year-speed.test.ts` (times below) |
| 8, 9, 10 | `sample-month.test.ts`, `reconciliation.test.ts` (random receipts in three currencies), `shares.test.ts` |
| 11, 12, 56 | `debts.test.ts` |
| 13, 14, 15 | `sample-month.test.ts`, `moments.test.ts`, `access.test.ts` |
| Offline receipts, change in the receipt's currency, a real gap | `moments.test.ts` |
| Budgets, years | `turns.test.ts`, `periods.test.ts`, `access.test.ts` |
| 23 to 26, 55, 57 | `activity.test.ts` |
| 42, 44, 51, 52 | `access.test.ts`; route matrix and table access in `test/architecture/` |
| Backlog items | `packages/db/test/receipt-guards.test.ts`, `credit-plan-guards.test.ts`, `test/billing/payments-rates.test.ts` |

**Criterion 7 is met by every report but one.** A year of 45,000 visits, invoices of two lines and receipts in two currencies, on the build container (4 cores) beside other tests, better of two: revenue 4.2 s (about 3 s when idle, 8 s before the work on its speed), its rows 2.4 s, the home 1.7 s, appointments 0.65 s, rounding 0.49 s, receivables 0.37 s, new patients 0.34 s, installments 0.26 s, follow-ups 0.23 s, expenses 0.11 s, sessions 0.07 s. Revenue is above the 2 s target; it is measured again on the clinic's server before the pilot (`docs/backlog.md`). It was made about 30 % faster on 2026-12-25, with the same figures (times in the backlog).

## Review
`reviewer` and `security-reviewer` ran on the first version; every finding below is fixed with a test, except those named in the [backlog](../backlog/README.md) («Reports: small follow-ups»).
- Blocking: a period in the year 9999 looped for ever; change in the receipt's own currency lowered what was collected and showed a false exchange gain; an offline receipt counted on its upload day.
- Also: missing allocations could hide as rounding (now a gap past 5 minor units); names and phones ignored «مرضاي فقط»; no limit on reads or on long reports at once; debts opened by `reports.finance` alone; paid installments without a rate were not listed.

## Notes for the next session
None.
