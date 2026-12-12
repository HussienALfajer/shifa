# A-06-03 Exchange rates: entry, history, guards and overrides

Status: Merged ([#260](https://github.com/HussienALfajer/shifa/pull/260)) · Tier: T0 · Branch: `feat/A-06-03-exchange-rates`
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
- Contracts (`packages/contracts/src/billing-rates.ts`): `BillingRate`, `RateNow`, `RatesNow`, `RateHistory`, `EnterRateRequest`, `EnterRateResult`, `RateText` (a positive decimal string, up to 12 integer digits and 10 decimals); routes `billingRatesNow`, `billingRateHistory`, `billingRateEnter`. Error codes `large_change`, `no_branch_override`; validation reasons `give_above_receive`, `old_pound`, `not_today`, `base_currency`, `currency_off`, `branch_scope`, `reason_required`, `rate`, `override_out_of_bound`; `ErrorBody` gains `previous`, `changePct`, `confirmPct`, `maxPct` (the API's `ErrorFigures`, carried by `ApiError` and `RequestValidationError`). Realtime: `BillingRatesSignal` `{ kind: "billing.rates", version }` on the staff channel (`version` is the count of the clinic's own rate rows).
- Database (expand only): `20261212130502_a06_exchange_rate` (table) and `20261212130505_a06_exchange_rate_policies` (ENABLE + FORCE RLS, tenant policy, `SELECT, INSERT` only: append-only). `exchange_rate`: `tenant_id`, `id` (PostgreSQL 18 `uuidv7()`, orders rows entered at the same instant: the schema has no sequence), `branch_id` (null for the clinic), `currency`, `base_currency` (rates against an earlier base are never read, gap 57), `receive`, `give` (NUMERIC, give ≤ receive, both null on an end row), `effective_at`, `source` (`manual`), `note`, `reason`, `change_pct` (stored at entry), `ends_branch_override`, `created_by`, `created_at`. Checks on currencies, values and text lengths. Isolation case `exchange-rate.ts`; classification `append-only`; privileges pinned. Rollback: drop the policy and the table in a contract migration (only the billing module reads it).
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
- After the reviews (OD-148: confirmed review findings), `rates.test.ts` and `rates-states.test.ts` were taken out of the lock, tests were added and nothing was loosened, then both were locked again:
  - `rates.test.ts`: a member without `billing.rates.manage` in a branch is refused a branch rate and that branch's history (403 `branch_not_held`) (review blocking finding 2, security review).
  - `rates-states.test.ts`: a new rate is measured from the rate in force, never one scheduled later today (review blocking finding 1); a reason is kept only for a change over the limit and a give side cut far needs confirmation (review, security review); only a branch rate in force now can be ended (review); an override value that is not a rate is refused with reason `rate` (security review).
- `packages/db/test/isolation/cases/exchange-rate.ts`: the history query orders by `id` instead of the dropped `seq` column (the schema-keys test refuses identity columns, A-01a criterion 1); the assertion is unchanged.
- Before locking: the API tests were moved from a fixed date to the database's clock with a whole-hour branch zone where the clock reads 10:xx (setup links are checked against the database's time), and split in two files under the 400-line limit (`rates.test.ts`, `rates-states.test.ts`, helpers in `rates-support.ts`); the override bound test takes a transaction.

## Stopped at
Reviews done and their findings fixed 2026-12-12; PR [#260](https://github.com/HussienALfajer/shifa/pull/260) merged 2026-12-12.

## Evidence
- Red first: `rate-rules.test.ts` failed on the missing module before `rate-rules.ts` existed.
- `apps/api` unit `test/billing/rate-rules.test.ts`: 12 passed. `test/billing/rates.test.ts` + `rates-states.test.ts`: 24 passed after the review fixes (19 before).
- `@shifa/db` isolation, architecture and privileges: 9 files, 194 tests passed with `exchange_rate`.
- `apps/api` architecture, contract and support matrix: route matrix 9, table access, OpenAPI, support matrix green.
- `pnpm verify` (fast, affected) on the final tree: format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test (92/92 tasks), e2e (71 passed): **all green**. One earlier run failed `clinic-web-a05-after-sync.spec.ts` (3) once (offline banner read `synced`), untouched by this slice and green on the rerun.
- After the review: `@shifa/db` schema keys, isolation, architecture, privileges: 10 files, 197 passed; `apps/api` DB-backed `test/billing`: 4 files, 38 passed.
- Reviewer (2 blocking, both fixed): the change was measured from a rate scheduled later today (now from the rate in force at `effectiveAt`); a branch rate and branch history were open to a member without the key in that branch (now 403 `branch_not_held`). Non-blocking fixed: `next` no longer shows clinic rates behind a branch rate in force; an end applies now and only to a branch rate in force; `largeChange` and the stored reason follow the limit; the setup lock is taken first; the realtime version counts the clinic's own rows instead of the global sequence; the `seq` identity column was replaced by `uuidv7()` ids (the schema-keys test refuses identity columns).
- Security reviewer (nothing blocking): fixed the give side over the limit, override value validation and the version leak; deferred to `docs/backlog.md` (From A-06-03): the override permission inside `checkOverride`, a future end and `next`, the five-minute tolerance test. Asked the owner: OD-193 (who may enter a clinic-wide rate).

## Notes for the next session
- A-06-06 calls `BillingRatesService.checkOverride(tx, { tenantId, branchId, currency, rate })` (export it through the module when it is used), checks `billing.rates.override` and audits both rates; `no_rate_today` (409) is A-06-06's code on save, read from `RatesNow` state `none_today`.
- A-06-04b reads the rate in force through `rowsForBranch` + `chooseRate` for its snapshot.
