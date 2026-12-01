# A-05-04 Next patient, calls, expected time and delay

Status: Planned · Tier: T0 · Branch: `feat/A-05-04-next-patient-expected-time-delay`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 2 (room moves), 9–12, 30 (call, done, delay) · Requirements: SCH-22, SCH-24, SCH-25 (recorded and shown) · Decisions: OD-169, OD-173

After [A-05-03](A-05-03-order-walk-ins-and-settings.md) (serialised schema).

## Goal
«التالي» finishes the doctor's current patient and calls the first waiting one in one transaction, from reception or from the doctor's «دوري»; recall, call a specific patient, «أعِده للانتظار» and «تراجع» work; each waiting patient has an expected time from the doctor's real pace plus the recorded delay.

## Plan
1. **Contracts** — `POST /queue/doctors/:id/next` (occurrence, expected current entry for safety), `/recall`, `POST /queue/entries/:id/call`, `/back-to-waiting`, `/reopen`; `CallEvent` (number, room label or doctor, at); `POST /queue/delays` (occurrence, minutes 5–180 or `started`, reason key); `GET /queue/mine` («دوري»: own current occurrence); `expectedAt` on each waiting entry; `doctorRoomToday` set from the board.
2. **Database** (expand only) — `queue_call` (tenant, occurrence, entry, number, room, at, by, device, kind `call | recall`), `queue_delay` (tenant, occurrence, minutes or started, reason, by, at), `queue_doctor_room` (tenant, doctor, branch, date, room): FORCE RLS, isolation cases.
3. **API** — next in one transaction under a per-occurrence lock: done, first in order to in room, call event; two presses call one patient, the second answers the state; room = appointment's, else the doctor's room today, else the doctor's default room in the branch (A-05-03's `queue_setting.default_room_id`, `room.source: default`), else none; `expectedTimes()` pure (average room time of the last 20 done visits in 30 days, fallback the type's duration, plus the delay), never stored; permission `queue.call` (doctor own); audit `queue.called`, `queue.done`, `queue.delay`.

Tests written first: concurrency — 20 parallel «التالي» on one doctor → one call per waiting patient, none skipped (9); a doctor calling another's queue 403 (10); room fallback chain; recall and specific call; back to waiting and undo of done the same day; expected time unit tests (average, fallback, delay, «بدأ») (11); delay bounds and its effect (12); isolation cases; audit rows.
Estimated hand-written lines: ~3,800.

## From A-05-01
Rows: «التالي» (409 `already_called` with the card, `nobody_waiting`), undo of a call within 8 s (I8), recall with `recallCount` and 429 `recall_too_soon` (I6, G24), call a patient, back to waiting (G14), delay with reasons (G1) and `affectedCount`, room for the day (G3), the summary (I2), `expectedAt` on every waiting entry and in walk-in options; «دوري» (`GET /queue/mine`, G13, G15). Criteria 31, 33, 34, 35, 43.
Names: the contract replaces `POST /queue/doctors/:id/next` with `POST /queue/:queueId/next` (200 with `call: null` for «إنهاء الحالي»), and `POST /queue/delays` with `PUT`/`DELETE /queue/:queueId/delay`; adds `POST /queue/calls/:callId/undo`, `POST /queue/entries/:appointmentId/reopen` (criterion 2) and `GET /queue/mine`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~3,800 + summary ~80 + undo ~150 + recall count and limit ~90 = **~4,100**.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Every write here emits a realtime signal once A-05-05 lands; keep the post-commit hook in the store.
