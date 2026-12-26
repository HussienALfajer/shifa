# A-06-08 Offline cash on A-05's outbox

Status: Done (#271, 2026-12-14) · Tier: T0 · Branch: `feat/A-06-08-offline-cash-and-sync`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 27, 28, 48 and the edge case of two devices paying one invoice; criterion 49 (a session past its day) for offline receipts · Requirements: SCH-31

## Goal
On a reception device offline, a member with an open session issues invoices and takes receipts, deposits and refunds at the last synced rate; at sync each command is applied by its online core, numbers become final, remaps are listed, and a double payment, a refund already made, a rate entered meanwhile, an invoice voided online and a session past its day or closed meanwhile come back as notices or conflicts, never dropped.

## Plan
Re-planned 2026-12-14 (OD-207, OD-208) against the code A-06-07 built: one slice by the owner's choice, ~5,800 hand-written lines (above the ~4,000 budget, ADR-0032), built in five checkpoints, each committed green before the next. Schema and contract changes stay in this slice; the UI is A-06-13's.

1. **Contracts** (`packages/contracts/src/offline-billing.ts` for the snapshot block and changes, `offline-billing-commands.ts` for the payloads and codes; `offline.ts` and `offline-commands.ts` extended, each under 400 lines):
   - `OfflineSnapshot.billing` (null when the member lacks `billing.charge` in the branch or billing is not set up): `rates` (`RatesNow` with `syncedAt`), `services[]` (today's branch prices, active only), `context` (units, notes, limits as `BillingContext`), `session` (own open session without `expected`, or null), `drawerCash[]` (currency and amount of the own session, kept on the device and never shown; gap 30), `openInvoices[]` (today's patients' draft, issued and partly paid invoices as `Invoice`), `patientCredit[]` (today's patients, base `Money`), `counters` (`nextInvoice`, `nextReceipt`: this device's next provisional numbers).
   - `OfflineChangeEntity` gains `invoice`, `receipt`, `rate`, `service`, `session` with their `data` (`Invoice`, `Receipt`, `RatesNow`, a branch price, the own session view); a member without `billing.charge` gets none of them.
   - `OfflineCommandType` gains `issue_invoice`, `pay`, `deposit`, `refund`; payloads as the contract's command table: `issue_invoice` (`patientRef`, `doctorMemberId`, `appointmentId`, `lines[]` (`serviceId`, `quantity`, `unitPrice` as stored), `discount`, `currency`, `provisionalNumber`, `ratesSeen[]`); `pay` and `deposit` (`PaymentRequest`'s fields with `invoiceRefs[]` (an invoice id or an `issue_invoice` command id), `provisionalNumber`, `ratesSeen[]` (`rateId`, `receive`, `give`)); `refund` (`RefundRequest`'s fields with `receiptRef` (a receipt id or a `pay`/`deposit` command id), `provisionalNumber`, `ratesSeen[]`). The single named `OfflineCommandPayload` gains these fields (optional; the generated clients hold no unions).
   - `OfflineRemaps` gains `invoiceNumber` and `receiptNumber` (`from` the provisional integer, `to` the final `2026-000184` string); `OfflineCreated` gains `invoiceId`, `receiptId`; `OfflineConflictCode` gains `refund_exceeds_paid`, `invoice_voided_online`, `session_past_day`, `session_closed` (OD-208); `OfflineNoticeCode` gains `overpaid_to_credit` (with the credit `Money`), `allocated_oldest`, `rate_superseded`, `service_inactive`; `OfflineRejectedCode` gains `discount_above_limit`, `no_session`, `rate_unknown`.
   - Billing writes that can be made offline (`POST /billing/invoices`, `…/issue`, `/billing/payments`, `/billing/refunds`) answer 403 `device_required` from a session with no registered reception device (OD-180; backlog A-06-04b).
2. **Database** (`packages/db/src/schema/offline.ts`, `billing-invoices.ts`, `billing-receipts.ts`, `billing-sessions.ts`; `/db-migration`, `/rls-policy`):
   - `invoice.provisional_number` and `receipt.provisional_number` (columns exist) filled with the minting device (`provisional_device_id`); unique per device and number; `billing_device_counter` (device, next invoice, next receipt) read into the snapshot and advanced at sync past the highest number the device used.
   - One command id space: `billing_command` and `queue_command` ids are checked against each other and `offline_command` (a shared `command_id` registry or a cross-check under the same advisory lock; the build picks the smaller change) so a `commandId` names one write anywhere (backlog A-06-04b).
   - Deferred change-counter triggers (A-05-08) on `invoice`, `receipt`, `exchange_rate`, `service_branch_price` and `cash_session`, with entities in `OFFLINE_CHANGE_ENTITIES` (backlog A-06-04b: invoice writes now reach the feed).
   - `OFFLINE_COMMAND_TYPES` gains the four types.
   - `cash_movement` and `receipt` on a closed session: refused, except a `late` row written by the sync path (session variable, as A-06-07's refund flag), counted in «الصناديق» as a difference and never changing the approved count (OD-208).
   - Classification, isolation cases and privilege pins for every new table and column.
3. **API** (`apps/api/src/modules/billing/offline-snapshot.ts`, `offline-changes.ts`, `offline-billing-apply.ts`, `offline-rates.ts`, `offline-numbers.ts`; the queue module's `OfflineApply` dispatches the billing types to them; each under 400 lines):
   - Snapshot: the `billing` block built in the billing module and added by A-05's snapshot service; `drawerCash` from A-06-05's expected balance (never sent through any other route).
   - Changes: billing entities read per change with the member's reach; a member who loses `billing.charge` gets `delete` for billing rows.
   - Commands, each on its A-06-04b/06/07 core in A-05-09's loop (device lock, stored result, savepoint, `too_old`):
     - `issue_invoice`: open, set lines and issue in one savepoint at the stored unit prices (a service made inactive since: applied with notice `service_inactive`); the final yearly number; remap `invoiceNumber`; `discount_above_limit` and `validation_failed` rejected.
     - `pay` and `deposit`: `invoiceRefs[]` resolved through earlier commands' stored `invoiceId` (`depends_on_failed`); the rates the device saw (`ratesSeen[]`) are checked to be the branch's rate rows with those values, current at or after the device's last snapshot (`rate_unknown` otherwise), and kept on the receipt (criterion 28); a newer rate entered since → notice `rate_superseded`; the invoice already paid by another device → the payment applied and the excess to patient credit, notice `overpaid_to_credit` (gap 37); a plan changed online → allocated to the oldest installment, notice `allocated_oldest` (gap 38); the invoice voided online → the payment written as credit, conflict `invoice_voided_online`; the session past its day → the receipt kept in that session, conflict `session_past_day` (criterion 49); the session closed meanwhile → a late receipt on it, conflict `session_closed` (OD-208); no own session at all → rejected `no_session`.
     - `refund`: `receiptRef` resolved as above; the cap read on the server; already refunded → nothing saved (within what was paid in its own currency it is taken whatever it is worth now, a part as its share of what was paid; audit BIL-1, `refunds-use.ts`), conflict `refund_exceeds_paid` (the cash left the drawer twice → «فتح صندوقي»); give rates from `ratesSeen[]` as for `pay`; session conflicts as for `pay`.
     - Final receipt numbers from A-06-06's sequence; remap `receiptNumber`; `created` with the invoice and receipt ids for the reprint.
   - A conflict that keeps money (`invoice_voided_online`, `session_past_day`, `session_closed`) answers `conflict` with `created` and `remaps` filled: recorded, and listed for review. `refund_exceeds_paid` records nothing.
   - Online-only actions have no offline type (criterion 27): open, count, close, expense, safe deposit, float adjustment, rate, override, void, settings, prices, rules; an unknown type is `validation_failed`.
   - `device_required` on the four online billing writes; the `billing.invoice` and session signals after each applied command; the upload's audit row gains billing counts (ids and counts only).
4. **Web** — none (A-06-13).
5. **Flutter** — none (the Dart client regenerates; fixtures get Dart decoders).
6. **End-to-end** — the S1 scenario suite (`apps/api/test/offline/offline-scenarios.test.ts`) extended server-side: two devices offline 2 h selling and paying one invoice, a refund on both, a rate entered meanwhile, a sync after midnight and a close from another device.

### Checkpoints
1. **Contracts and schema** (~1,500): contracts and codes, provisional numbers and the device counter, one command id space, billing change triggers, late movements, classification, isolation, privileges; drift and OpenAPI regenerated; locked tests red.
2. **Snapshot and changes** (~900): the billing block, `drawerCash`, counters, billing changes with reach, `device_required`.
3. **Issue and pay offline** (~1,500): `issue_invoice`, `pay`, references to earlier commands, `ratesSeen` checks and the stored rate, final numbers and remaps, double payment to credit, oldest installment, rate superseded.
4. **Deposit, refund and session conflicts** (~1,100): `deposit`, `refund` with `refund_exceeds_paid`, `invoice_voided_online`, `session_past_day`, `session_closed` with late rows (OD-208).
5. **S1 suite and review** (~800): the scenario suite, route matrix and contract tests for every row; reviewer and security reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): the snapshot's `billing` block (rates with `syncedAt`, today's branch prices, context, own session without `expected`, `drawerCash` kept on the device, provisional counters, credit), changes for billing entities, the commands `issue_invoice`, `pay`, `deposit`, `refund` with their remaps (`invoiceNumber`, `receiptNumber`), conflicts (`refund_exceeds_paid`, `invoice_voided_online`, `session_past_day`) and notices (`overpaid_to_credit`, `allocated_oldest`, `rate_superseded`); a payment after an offline invoice refers to the invoice's command as A-05's `patientRef`.
- Spec criteria added and changed: 27 (provisional numbers as words, «فاتورة مؤقتة 12»), 48 (gaps 37–39).
- `invoice_voided_online` was not drawn; its row uses the drawn conflicts' shape (the payment kept as credit). Told to the owner at A-06-01's close.
- Components: none.

## Plan decisions (2026-12-14)
- OD-207: one slice above the budget, five checkpoints.
- OD-208: a payment whose session was closed online before sync is a late movement on the closed session, a difference for review in «الصناديق», conflict `session_closed`; the cash is never dropped. The contract gains the code (A-06-13 shows it with the conflicts' row shape).
- A conflict that keeps money answers `conflict` with the receipt it recorded; A-05's rule "a conflict is never applied later" holds (nothing is re-applied).
- The device's rates are trusted only as rate rows of the branch with matching values, current at or after its last snapshot; a device cannot bring its own rate.
- Backlog taken in: `device_required` and one command id space (A-06-04b, OD-180), invoice changes in the feed (A-06-04b).
- Left in the backlog: A-06-07 review N1–N6 and security L3–L5, OD-199, OD-203.
- The T0 second-session critique is waived for A-06 plans (owner, 2026-12-11).

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 27 | Snapshot `billing` block: rates with `syncedAt`, active branch prices, own session without `expected`, `drawerCash` only here, counters per device, open invoices and credit of today's patients; null without `billing.charge`; billing changes in commit order, `delete` on lost reach; no offline type for any online-only action; 403 `device_required` on the four online writes |
| 27, 28 | `issue_invoice` then `pay` referring to it: final numbers, remaps `invoiceNumber` and `receiptNumber`, `created` ids; replay answers the same result; upload order kept; `depends_on_failed` when the invoice command was rejected; `service_inactive` notice at the stored price; `discount_above_limit` rejected |
| 28 | The stored rate kept with notice `rate_superseded`; a forged or unknown rate `rate_unknown`; a rate older than the device's last snapshot refused |
| 48 | Two devices pay one invoice: both kept, the excess to credit with `overpaid_to_credit`; a refund already made on the server: nothing saved, `refund_exceeds_paid`; a plan changed online: `allocated_oldest`; every row stored and replayed unchanged |
| 49, OD-208 | `session_past_day`: kept in that session and listed; `session_closed`: a late row, the approved count unchanged, the difference in the day's view; `invoice_voided_online`: the payment as credit; `no_session` rejected |
| Ids | A `commandId` used by a queue write answers `command_id_taken` for a billing write and the reverse |
| Isolation | Cross-tenant cases for `billing_device_counter` and late rows; billing changes never show another clinic's or branch's rows; route matrix rows unchanged in access, `device_required` added |
| S1 | Two devices 2 h offline with sales, refunds and a double payment; sync after midnight; a close from another device; tenant scoping |

Estimated hand-written lines: ~5,800 (budget ~4,000; above it by the owner's choice, OD-207). Re-estimated 2026-12-14 from A-06-07 (~6,800 planned) and A-05-09's offline loop.

## Build decisions (2026-12-14)
- Migrations: `20261213224009_a06_offline_cash` (expand, generated: `billing_device_counter`, `provisional_device_id` on invoice and receipt, `late` on receipt and `cash_movement`, the widened entity and type checks) and `20261213224045_a06_offline_cash_policies` (expand, custom: RLS and grants of `billing_device_counter`, the late-row guards on `cash_movement` and `receipt`, the billing change triggers). Rollback: a later migration drops the triggers and functions, restores the A-06-05 guard and drops the table and columns (contract step); nothing reads them before this slice.
- Late rows: `allowLateMovement` (`app.late_movement`, reset by every wrapper) lets a non-open session take a row only when it is marked `late`; an unmarked row on a closed session and a late row on an open one are refused. Late rows stay outside the session's figures (`factsOf`) and are summed apart as `SessionDayCurrency.late`.
- `device_required` applies to the four online writes only for a member who holds `queue.offline` in the branch (owner, receptionist, assistant) and whose session has no device; accountants and doctors are not reception devices and are exempt.
- One command id space: a cross-check under the command's advisory lock (`billing_command` ⇄ `queue_command` and `offline_command`), not a shared registry: the smaller change.
- The web shell keeps compiling: its words gain the four types and the new codes (`@shifa/i18n` queue), and billing commands leave the queue day unchanged; the billing screens are A-06-13's.
- Migration `20261213233758_a06_offline_snapshot_rates` (expand, generated): `billing_device_counter.snapshot_rate_ids` (uuid[], default empty), the rate rows the device's last snapshot gave. A seen rate is the device's when its last snapshot gave it, it is in force now, or it was entered after that snapshot (a change sent it); timestamps alone cannot order a snapshot and a rate entered in the same instant. Rollback: drop the column (contract step).
- The billing cores run inside the queue's loop as plain functions of the billing module (`offlineIssue`, `offlinePay`), references resolved in the queue through the member's own stored results; a conflict met while the money is written (`invoice_voided_online`, `session_closed`, `session_past_day`) comes back as `kept` and is stored as the command's conflict with what it wrote (`created` answered under a conflict too). The offline-only rejections (`no_session`, `rate_unknown`) are an `OfflineRejection`, never an HTTP code; another billing 409 is `validation_failed`.
- `issue_invoice` inserts the draft without its appointment and sets it at issue, so a draft of the same appointment opened online never blocks the sync (one open draft per appointment). A unit price stands when it is the service's price now or the `from` of a price change since the device's last snapshot; `allocated_oldest` marks a plan created or changed since that snapshot.
- `pay` reuses `paymentPlan` with an offline part (payments-offline.ts): the held session in any state, the seen rates, the change worked out against `dueSeen`, and what it applied above what is due now moved to credit (`excess`); `writePayment` marks the receipt offline with its provisional number and writes `late` rows without touching a session that is not open.
- `deposit` goes through the same offline receive (`offlineReceive`, kind `deposit`); `refund` reuses `refundPlan` with the held session and the seen give rates, and `writeRefund` marks it offline as a payment is; the cap is read at sync, so a refund already made online is the conflict `refund_exceeds_paid` with nothing saved.
- Migration `20261213235235_a06_offline_refund_guard` (expand, custom): `invoice_guard()` took a fall in what an invoice has paid only from a refund row whose `xmin` is the top-level transaction, which a savepoint's rows never are. The refund write now names its receipt in `app.refund_receipt` (`markRefund`, transaction-local, cleared by every wrapper's `contextSetup()`), and the guard also takes that refund. Rollback: restore A-06-07's `invoice_guard()`.

- Review fixes (reviewer and security-reviewer, 2026-12-14):
  - Migration `20261214000614_a06_offline_snapshot_session` (expand, generated): `billing_device_counter.snapshot_session_id`, the member's session the last snapshot gave the device. A session that is not open takes an offline command (late rows) only when it is that session or it was counted or closed after the snapshot; an older session is `no_session` (security H1). Rollback: drop the column.
  - The snapshot's rate ids include today's `next` rates (review B3); the snapshot, its rates, prices and session count for no longer than `maxAgeDays` (A-05's `too_old`, security M2; 36 hours until the audit of 2026-12-26: a device that was closed for a weekend holds rates that old, and they stay the rows its own snapshot gave, so no invented rate is taken).
  - Since the security review of 2026-12-26: a device with no usable snapshot can name only the open session and what is in force; a session that ended more than 36 hours before the cash moved is `no_session`; `billing.offline_refused` and `billing.rate_superseded` are the audit rows; late cash is shown on the day it arrives and on its session (`perCurrency[].late`), and a count that includes it always awaits approval (`sessions-late.ts`, `offline-billing-audit.ts`).
  - A billing command whose id an online billing write of the same member and kind used answers `replayed` with that write's invoice or receipt; another member's, another kind's or a queue write's id is `command_id_taken` (review B4, N2, security L2).
  - Offline, a deposit with no invoice takes the branch of the held session, and a deposit on an invoice paid or voided meanwhile is taken as a payment would be (credit, `invoice_voided_online`); credit spent meanwhile is not refused: the credit left is used and the invoice owes the rest (review B2, security L1).
  - A snapshot that carried billing marks its cursor (`.b`); the changes route answers 410 `cursor_too_old` to such a cursor when the member no longer holds `billing.charge`, so the device re-snapshots without billing (review B5).
  - A late receipt is left out of a session's receipt count and rounding, as its movements are (review N3).
  - Not changed (review B1): the "Locked test changes" section was dropped from the working copy during checkpoint 4 and restored before the review fixes; every change is listed below. The rest go to `docs/backlog.md`.

## Locked test changes
- `billing-snapshot.test.ts` (`device_required`): the test world's owner has a registered device (A-05's `dayWorld`), so the refusal is asked of a receptionist with none (`bareMember`); the assertions are unchanged.
- `billing-snapshot.test.ts`: the online payments' tenders are `{ currency, amount }` (`PaymentRequest`), not `Money` (`minor`); the test sent the wrong shape and got 400.
- `billing-conflicts.test.ts` (`invoice_voided_online`): a voided invoice's state is `voided` (A-06-04b's state name), not `void`.
- `billing-conflicts.test.ts` (`session_closed`): the other desk's drawer also holds the first test's 150,000 SYP sale, so counting the float alone was over the threshold (`awaiting_approval`, not `closed`); it now counts 650,000 SYP. The assertions are unchanged.
- `billing-conflicts.test.ts` (`session_past_day`): the visit was booked at 13:00, outside the doctor's slots (09:00–13:00, `outside_hours`); it is booked at 10:00.
- `offline-billing-scenarios.test.ts`: the visits were booked after the clock moved to 09:00, so the 09:00 start was in the past (400 `past`); they are booked before the clock moves to 11:00 (the commands keep the clock's time as their device time).

## Test changes outside the locked set
- `apps/api/test/offline/billing-sync-guards.test.ts` (new): the review fixes (replay of an online id, a queue id, an older session, a deposit on a session closed meanwhile, the billing cursor).
- `apps/api/test/offline/billing-deposit-refund.test.ts` (new): a deposit and a refund applied offline (the locked tests cover only the refund's conflict).
- `apps/api/test/billing/sessions-day.test.ts`: the day's exact objects gain `late` (zero there): the new field of `SessionDayCurrency` (OD-208).

## Stopped at
Checkpoint 5: review findings fixed and committed. Next: `pnpm verify`, evidence, PR.

## Evidence
- `pnpm verify` (2026-12-14, final tree `79e54476`): format, instructions, lint-root, scripts-test, file-length, pub-get, drift PASS; typecheck+lint+test 41/43 tasks green. `@shifa/db#test` failed only on PostgreSQL connection exhaustion on this machine (`53300 remaining connection slots are reserved`, `too many clients`; no assertion failure). Re-run alone: `pnpm --filter @shifa/db exec vitest run --maxWorkers=4` → Test Files 78 passed, Tests 1010 passed. CI's `verify (full)` is the gate.
- By path: `test/offline` 23 files, 109 tests passed; `test/billing` 29 files, 236 passed; `test/queue` + `test/architecture` 36 files, 313 passed. Typecheck and lint (`turbo run typecheck lint --affected`) 32/32; drift clean (api-client-dart skipped locally, run in CI).
- Isolation suite: in the `@shifa/db` run above (`billing_device_counter` has its case).
- Screenshots / recordings: none (API slice).
- Reviewer findings fixed: B2 (deposit branch, deposit on a settled invoice, credit spent meanwhile), B3 (`next` rates), B4 and N2 (ids used online), B5 (billing cursor), N3 (late receipts out of a session's counts); B1 was a lost working-copy section, restored. Security findings fixed: H1 (held session only), M2 (snapshot window for rates, prices and sessions), L1, L2. Deferred to `docs/backlog.md`: M1 (owner decision on `drawerCash`), N1, M2's price notice, N4/L4 audit, N5, N6, N7, N8/L3, the `verify` flake.

## Notes for the next session
- Reuse A-05-09's `OfflineApply`, `failureOf`, stored results and device lock; A-06-04b's invoice cores, A-06-06's `paymentPlan()` and A-06-07's `refundPlan`, `lockCredit` and credit ledger.
- `apps/api/src/modules/queue/offline.service.ts` is at 316 lines: put the billing block in the billing module and call it.
