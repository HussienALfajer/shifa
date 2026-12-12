# A-06-03 Exchange rates: entry, history, guards and overrides

Status: In review · Tier: T0 · Branch: `feat/A-06-03-exchange-rates`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 5–8, 33 (criterion 9 removed) (rate entered, override) · Requirements: BIL-06 to BIL-09 (BIL-10 deferred)

## Goal
An accountant enters today's rates several times a day with history and old-pound guards; every reader gets the current rate and its age.

## Plan
1. Contracts — rate entry, current rates, history.
2. Database — append-only `exchange_rate` (receive, give ≤ receive, effective time, author, source, reason; no UPDATE/DELETE grants), branch override.
3. API — current-rate choice (latest not in the future, branch over clinic), stale flag, none-since-branch-day-began flag, confirmation over the clinic's limit (default 10%) with a required reason, ×100/÷100 refusal, override validation (`billing.rates.override`, reason, deviation within the maximum) as a function A-06-06 calls.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: unit tests of current-rate choice, cross rates and each guard; API tests of entry, split rates, future rate, override bounds and audit; append-only grants test; isolation cases.
Estimated hand-written lines: ~3,500 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- **The reference rate is dropped** (owner, 2026-12-11; criterion 9 removed): no `reference_rate` table, route or field; removed from the plan above.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «أسعار اليوم» (`GET /billing/rates/now`, the rates signal), «أسعار الصرف» (`GET/POST /billing/rates`: `changePct`, required reason over the confirmation limit, `old_pound`, `give_above_receive`, `not_today`, ending a branch rate), the no-rate and stale rows of «الدفع», the override bound check A-06-06 calls.
- Spec criteria added: 34 (rate states; gaps 1–7), 50 (gaps 43–45); improvements 3 (signal `billing.rates`) and 19 (`changePct`).
- Components: none.

## Built
- Contracts (`packages/contracts/src/billing-rates.ts`): `BillingRate`, `RateNow`, `RatesNow`, `RateHistory`, `EnterRateRequest`, `EnterRateResult`, `RateText` (a positive decimal string, up to 12 integer digits and 10 decimals); routes `billingRatesNow`, `billingRateHistory`, `billingRateEnter`. Error codes `large_change`, `no_branch_override`; validation reasons `give_above_receive`, `old_pound`, `not_today`, `base_currency`, `currency_off`, `branch_scope`, `reason_required`, `rate`, `override_out_of_bound`; `ErrorBody` gains `previous`, `changePct`, `confirmPct`, `maxPct` (the API's `ErrorFigures`, carried by `ApiError` and `RequestValidationError`). Realtime: `BillingRatesSignal` `{ kind: "billing.rates", version }` on the staff channel (`version` is the new row's `seq`).
- Database (expand only): `20261212120912_a06_exchange_rate` (table) and `20261212120913_a06_exchange_rate_policies` (ENABLE + FORCE RLS, tenant policy, `SELECT, INSERT` only: append-only). `exchange_rate`: `tenant_id`, `id`, `seq` (identity, orders rows entered at the same instant), `branch_id` (null for the clinic), `currency`, `base_currency` (rates against an earlier base are never read, gap 57), `receive`, `give` (NUMERIC, give ≤ receive, both null on an end row), `effective_at`, `source` (`manual`), `note`, `reason`, `change_pct` (stored at entry), `ends_branch_override`, `created_by`, `created_at`. Checks on currencies, values and text lengths. Isolation case `exchange-rate.ts`; classification `append-only`; privileges pinned. Rollback: drop the policy and the table in a contract migration (only the billing module reads it).
- API (`src/modules/billing/`): `rate-rules.ts` (pure: `latestAt`, `chooseRate`, `checkEntry`, `changePctOf`, `overrideVerdict`), `rates-store.ts` (today's rows of a branch and its clinic plus each scope's latest before the branch day, so a long history is never read whole; history pages; wire mapping with author names), `rates.service.ts` (`now`, `history`, `enter`, `checkOverride(tx, …)` for A-06-06). Routes: `GET /billing/rates/now` (`billing.view` in the branch: 404 / 403 `branch_not_held` as the context), `GET /billing/rates` and `POST /billing/rates` (`billing.rates.manage`; a support session reads the history; a branch rate also needs the key in that branch). Entries in a clinic run one at a time (the setup row is locked). Audit `billing.rate_entered` (`currency`, `scope`, `branchId`, `split`, `largeChange`, `endsBranchOverride`; never a value, note or reason).

## Built differently from the plan (contract rows updated)
- `RatesNow.rates[]` carries each currency's `state`, `current`, `clinicRate` and `lastRateBeforeToday` (the contract listed `state` and `lastRateBeforeToday` beside the list); `Rate` gains `base` and `enteredAt`.
- `POST /billing/rates` answers `{ rate, now }`; `now` is the branch the rate reaches (a clinic rate: the member's current branch, or null).
- The history takes `limit` (1–100, default 50); the cursor is the offset given as `nextCursor`.
- `old_pound` applies to every currency and either side: at least ×50 or at most ÷50 of the previous rate. `large_change` is measured on the receive side.
- A branch's first rate is guarded against the clinic's rate in force (so ×100 cannot slip in through a branch), with `changePct` null (the first of its scope).
- `not_today` allows a device clock up to 5 minutes behind the server (taken as now).
- A clinic rate needs `billing.rates.manage` where the guard checks it (the member's current branch), not in every branch; a branch rate needs it in that branch. Recorded for the owner (Found).
- The override bound check is a service method (`checkOverride(tx, …)`) for A-06-06's own transaction; no route of its own in this slice.

## Locked test changes
- None after locking. Before locking: the API tests were moved from a fixed date to the database's clock with a whole-hour branch zone where the clock reads 10:xx (setup links are checked against the database's time), and split in two files under the 400-line limit (`rates.test.ts`, `rates-states.test.ts`, helpers in `rates-support.ts`); the override bound test takes a transaction.

## Stopped at
API layer built 2026-12-12; verify, review and PR next.

## Evidence
- Red first: `rate-rules.test.ts` failed on the missing module before `rate-rules.ts` existed.
- `apps/api` unit `test/billing/rate-rules.test.ts`: 12 passed. `test/billing/rates.test.ts` + `rates-states.test.ts`: 19 passed.
- `@shifa/db` isolation, architecture and privileges: 9 files, 194 tests passed with `exchange_rate`.
- `apps/api` architecture, contract and support matrix: route matrix 9, table access, OpenAPI, support matrix green.
- `verify` (fast): <summary line>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
- A-06-06 calls `BillingRatesService.checkOverride(tx, { tenantId, branchId, currency, rate })` (export it through the module when it is used), checks `billing.rates.override` and audits both rates; `no_rate_today` (409) is A-06-06's code on save, read from `RatesNow` state `none_today`.
- A-06-04b reads the rate in force through `rowsForBranch` + `chooseRate` for its snapshot.
