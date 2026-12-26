# A-06-05 Cash sessions, movements and the blind close

Status: Done (#265, 2026-12-13) · Tier: T0 · Branch: `feat/A-06-05-cash-sessions-and-close` (a cloud session builds on its own `claude/…` branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 22–24, 26, 46, 49, 33 (session opened and closed, close approved); the Z report data for criterion 25 · Requirements: BIL-24 to BIL-29, BIL-36 (daily close only), PLT-03 (cash boxes per branch)

## Goal
Each cashier opens their own drawer in a branch with a float per currency, records expenses, safe deposits and float adjustments, and closes blind; a difference above the threshold goes to an approver. The owner and the accountant see every session and the day's close per currency, never netted, and print the Z report.

## Plan
Re-planned 2026-12-12 (OD-196 to OD-198): one slice by the owner's choice, ~5,200 hand-written lines (above the ~4,000 budget, ADR-0032), built in four checkpoints, each committed green before the next. Schema and contract changes stay in this slice; A-06-06 (receipts) starts after it merges.

1. **Contracts** (`packages/contracts/src/billing-sessions.ts`, `billing-session-routes.ts`; split under 400 lines):
   - `Session` as the contract defines it, with `expected` and `difference` absent (not zero) unless the reader holds `billing.cash.approve` or is the own cashier after the count; before the count the own cashier gets `saleCount` and `refundCount` instead of `sales`, `refunds` and `nonCash` (OD-197); `remindedAt` (the remind row).
   - `SessionMovement` (`at`, `kind`, `currency`, `amount` absent on `sale` and `refund` before the count, `ref`, `byName`), `MySession` (`session`, `movements[]`, `lastClose`), `OpenSessionRequest`, `ExpenseRequest` (no photo: OD-196), `SafeDepositRequest`, `FloatAdjustmentRequest`, `CountRequest` (`commandId`, `counts[]` by `amount` or `notes[]`), `ApprovalRequest` (`note`), `SessionDay` (`day[]` per currency, `roundingTotal`, `nonCash`, `sessions[]`), `ZReport` (print fields of the contract's Z report row).
   - Errors: `session_already_open`, `previous_not_closed` (`sessionId`), `session_not_open`, `exceeds_drawer` (no figure), `already_counted`, `own_session`, `not_awaiting`, `not_closed`, `not_not_closed`; `validation_failed` reasons `archived_category`, `count_currency` (a currency missing, twice, or not enabled), `note_value` (a note not in the currency's notes).
   - The `billing.session` signal (`sessionId`, `version`; criterion 49) in `realtime.ts`; `BillingOwnSession.state` gains `counting`, `not_closed`.
2. **Database** (`packages/db/src/schema/billing-sessions.ts`; `/db-migration`, `/rls-policy`):
   - `cash_session` (tenant, branch, member, device label, opened/closed at, `branch_day` (the branch-local date it opened), state, approval by/at/note, `reminded_at`, version); a partial unique index: one open session (state not `closed`) per member and branch.
   - `cash_session_currency` (float, counted, counted notes as checked JSON, expected and difference frozen at the count, over-threshold, the threshold in minor units then in force); `bigint` minor units only.
   - `cash_movement`, append-only (INSERT and SELECT grants only; a trigger refuses UPDATE and DELETE as for rates): kind (`sale`, `refund`, `expense`, `safe_deposit`, `float_adjustment`), currency, signed amount, `non_cash` flag, optional `receipt_id` (filled by A-06-06; no foreign key until receipts exist), expense category, note, author.
   - FORCE RLS on all three with `current_tenant_id()` policies, classification entries, isolation cases, privilege pins; audit events `billing.session_opened`, `billing.session_closed`, `billing.close_approved`, `billing.close_sent_back` (codes and ids only, no amounts in free text). Guards: a closed session never reopens; a frozen count is written once.
3. **API** (`apps/api/src/modules/billing/sessions*.ts`; `/add-endpoint` for each route, route matrix rows):
   - `GET /billing/sessions/mine?branchId=` with `lastClose` (improvement 17); `POST /billing/sessions` (online only, enabled currencies only, `previous_not_closed` when the own session in the branch is past its day).
   - `POST …/expenses` (an active category of the clinic), `…/safe-deposits` and `…/float-adjustments` (own open session only; `exceeds_drawer` against the expected cash without giving the figure).
   - One expected-balance function per session and currency (float + movements, cash only; non-cash apart), used by every read, by the count, and exported for A-06-06's `drawerShort[]`.
   - `POST …/count` (blind; amount or notes × quantity; frozen expected and difference per currency, never netted; over-threshold when the absolute difference is above `closeThresholdUnits` × the currency's cash unit; `closed` or `awaiting_approval`); `…/approve` and `…/recount` (`billing.cash.approve`, a note, never on one's own session; recount clears the count and returns to `counting`).
   - The state `not_closed` derived from the branch's day (A-05's branch time zone): a session opened on an earlier branch day and not closed; the helper is exported for A-06-06's `session_past_day`.
   - `GET /billing/sessions?branchId=&date=` (the day per currency for the branch day, sessions with `expected`; support session read only); `POST …/remind` (202; stores `reminded_at` and sends the `billing.session` signal; the cashier's «صندوقي» shows it from `GET …/mine`); `GET …/z-report?width=` (own session or `billing.cash.approve`; `receiptCount` and `roundingTotal` zero until A-06-06 writes receipts).
   - Wiring: `session` in `GET /billing/context` (A-06-02 returns null today); `lockedOn[]` in `GET /billing/settings` and 409 `currency_in_open_session` in `PUT /billing/settings` (the refusal A-06-02 left for this slice, gap 55).
   - Branch scoping on every route: the member's branches; a doctor holds `billing.cash.session` only through the toggle (off by default).
4. **Web** — none (A-06-12).
5. **Flutter** — none.
6. **End-to-end** — none (the blind-close journey is A-06-12's).

### Checkpoints
1. **Contracts and schema** (~1,500): contracts and errors, migrations with RLS, guards, classification, isolation cases, privileges; drift and OpenAPI regenerated; locked tests red.
2. **Open and movements** (~1,500): open, mine, expenses, safe deposits, float adjustments, the expected balance, context `session`, the settings refusal; their tests green.
3. **Blind close and approval** (~1,200): count by amount and notes, threshold per currency, approve and recount, `not_closed`, the signal, audit rows.
4. **The day, remind and the Z report** (~1,000): `GET /billing/sessions`, remind, Z report data, route matrix and contract tests for every row; reviewer and security reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «صندوقي» (every row: `GET /billing/sessions/mine` without `expected` before the count, open with `previous_not_closed`, expenses, safe deposits, float adjustments, the count by amount or notes, approve and recount with `own_session`), «الصناديق» (`GET /billing/sessions` with the day per currency, remind), the Z report data, the `billing.session` signal, `session` in `GET /billing/context`, `lockedOn[]` and `currency_in_open_session` in billing settings.
- Spec criteria added: 46 (gaps 30, 31, 33), 49 (gaps 40–42); improvements 16 (count by notes), 17 (float from the last close), 18 (receipt count).
- The A-06-01 reviewer's question on what «صندوقي» shows before the count is answered by OD-197 (counts for sales and refunds). The offline `drawerCash` sits in the device store (A-06-08).
- Components: none (the Receipt component prints the Z report; A-06-12).

## Plan decisions (2026-12-12)
- OD-196: the expense photo is deferred until file storage exists; no `photoUploadId` (backlog).
- OD-197: before the count the own cashier sees counts of sales and refunds, not their amounts.
- OD-198: one slice above the budget, four checkpoints.
- Remind is stored (`reminded_at`) as well as signalled, so a cashier who was not connected still sees it on «صندوقي».
- Sales and refunds have no writer until A-06-06; tests insert `sale` and `refund` movements through a test helper in `packages/db`'s test support, never through a route.
- The T0 second-session critique is waived for A-06 plans (owner, 2026-12-11).

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 22 | One open session per member and branch (409 `session_already_open`, also under two concurrent opens); a second branch allowed; `previous_not_closed`; float only in enabled currencies; doctor without the toggle 403, with it allowed |
| 23 | Expense, safe deposit and float adjustment as movements per currency; archived category 400; `exceeds_drawer` without a figure; another member's session 404; movements cannot be updated or deleted (privileges and trigger) |
| 24, 46 | `expected` absent before the count for the own cashier (mine, context, list), present for an approver; sales and refund amounts absent before the count, counts present (OD-197); the count by notes equals the sum; `already_counted`; differences per currency never netted (+20 TRY and −20 USD stay two differences); threshold at two cash units exactly not over, one minor unit above over; `awaiting_approval` then approve or recount |
| 49 | `own_session` 403 for an approver on their own session; `not_awaiting`; `not_closed` past the branch day (Azaz and Aleppo zones); remind stored and signalled, 409 `not_not_closed`; the day per currency for a branch with closed and open sessions, safe deposits apart, never netted; a branch not the member's 404; support read only |
| 25 (data) | Z report fields for 80 mm and A4 against a hand-computed session; 409 `not_closed` before the count; another cashier 404 |
| 26 | Open and closed sessions per branch with `not_closed` |
| 33 | One audit row per open, close, approval and send-back, codes and ids only, no names or amounts in text |
| gap 55 | `PUT /billing/settings` turning off a currency held by an open session → 409 `currency_in_open_session` with `sessionIds[]`; `lockedOn[]` in the read |
| Isolation | `cash_session`, `cash_session_currency`, `cash_movement` cross-tenant cases; route matrix rows for every new route |

Estimated hand-written lines: ~5,200 (budget ~4,000; above it by the owner's choice, OD-198). Re-estimated 2026-12-12 from A-06-04b's actual size (~4,900 against ~3,100 planned).

## Stopped at
2026-12-12: checkpoints 1–4 built and green (contracts, schema, API: every route, route matrix, drift); next: `verify`, reviewer and security reviewer, PR.

## Build decisions (2026-12-12; contract rows updated in this slice)
- `exceeds_drawer` also refuses an expense larger than the drawer holds, not only safe deposits and float adjustments.
- Answers: an expense returns `{ session, movement }`; a safe deposit and a float adjustment return the `Session`.
- `roundingTotal` is money in the clinic's base currency (zero until A-06-06).
- The Z report is printable once counted (awaiting approval or closed); before the count 409 `not_closed`.
- The day view on today also lists sessions left open from earlier days («لم يُغلق»); `closedExpected`, `counted` and `difference` sum the counted sessions, `openNow` the uncounted ones.
- An approver sees the full view of every session in the branch, their own too; only approving and sending back their own is refused.
- Movements need state `open` on its own branch day (409 `session_not_open` otherwise); the count is allowed while `open` or `counting`, also past the day, so a session left open closes by its count.
- `lockedOn[]` and `currency_in_open_session` count sessions on their branch day and counted sessions awaiting approval; a session left open past its day takes no movement and keeps its own currencies for the count, so it locks none.
- A count may name at most 10 entries; a currency twice is 400 `count_currency` (the contract's array limit no longer pre-empts the reason).
- Dates (`branchDay`, `date`) use the shared `CalendarDate` pattern, as the other contracts, so the Dart client keeps them as strings.
- The send-back note is required but not stored (the approval columns hold only the closing approval; audit rows carry no notes): logged as a backlog item.
- Movements are listed in the order written (uuidv7 ids), not by `createdAt`, so the test clock does not reorder them.

## Locked test changes
- None.

## Review fixes (2026-12-13)
- Reviewer B1 (blocking): `cash_session_currency_guard` now refuses any change to a closed session's currencies (clearing a frozen count and writing it again passed before); `cash_movement_closed_guard` refuses a movement into a closed session. New test `packages/db/test/cash-session-closed.test.ts`.
- N2: `GET /billing/sessions?date=` refuses a date that does not exist (400, was a 500 from PostgreSQL).
- N3: on today, «الصناديق» also lists earlier-day sessions awaiting approval.
- N5: opening a session takes the billing setup lock, so it cannot race a save turning a currency off.
- N4, N6 and the `exceeds_drawer` probe note: `docs/backlog.md`.
- Security review L2 (defence in depth): `cash_movement_closed_guard` takes movements only into an `open` session; `cash_session_currency_guard` (now on INSERT too) adds a currency only at the opening, uncounted, and writes a count only while the session is open or counting (the recount's clear while awaiting approval passes). A session the clinic cannot see is left to the tenant policy (the isolation runner's refusal).
- Security review M1 (a recount after a send-back can close at the expected figure, and the first count is lost): an owner decision, OD-199; built as the locked tests assert until the owner answers.
- Security review L1 (`exceeds_drawer` probing): `docs/backlog.md`.
- `verify:full` caught missing Arabic error messages for the ten new codes: added to `packages/i18n` (`ar/errors.json`), for the owner to review the wording.

## Evidence
- `pnpm verify:full` on 9eff6a7: 14 of 15 steps PASS (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, build, boot, ui-browser, ui-storybook, ui-storybook-build, ui-screenshots, e2e); `typecheck+lint+test` failed on one `@shifa/db` test (`schema-keys`: `cash_session_currency` had a non-uuid primary key). Fixed with migration `20261213015202_a06_cash_session_currency_key`, then: `pnpm --filter @shifa/db test` 75 files, 958 tests passed; `@shifa/api` `test/billing` + `test/architecture` 22 files, 175 tests passed; `turbo run typecheck lint --affected` 32/32; `check-drift --full` clean (Dart client 280 tests passed). CI's `verify (full)` is the final gate.
- Isolation suite: `cash_session`, `cash_session_currency`, `cash_movement` direct and pooled, passed (within the 958).
- Screenshots / recordings: none (API slice).
- Reviewer findings fixed: B1 (closed-session count rewrite), N2 (non-existent date 500), N3 (earlier-day awaiting sessions on today), N5 (open racing a currency turn-off); security L2 (guards on movements and counts by state). Deferred to backlog: N4 (count retry after send-back), N6 (Z report rates footer), L1 (`exceeds_drawer` probing). Owner decision: OD-199 (security M1).

## Migrations
- `20261212220233_a06_cash_sessions` (expand: three new tables), `20261212220239_a06_cash_session_policies` (custom: RLS, grants, guard triggers), `20261213015202_a06_cash_session_currency_key` (expand: uuid key on `cash_session_currency`, the currency unique per session). Rollback: the tables are new and hold no data before A-06-05 ships; drop them in reverse order.

## Notes for the next session
- A-06-06 depends on three exports of this slice: the expected balance per currency (`drawerShort[]`), the past-day helper (`session_past_day`) and the session state (`session_awaiting_approval`).
