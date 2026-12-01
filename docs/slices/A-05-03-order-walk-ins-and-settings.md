# A-05-03 Order, walk-ins, emergency and queue settings

Status: Planned · Tier: T0 · Branch: `feat/A-05-03-order-walk-ins-and-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 5, 6, 8, 29 (per doctor × branch), 30 (emergency, manual move) · Requirements: SCH-16 (walk-in numbers), SCH-20, SCH-21, SCH-23 · Decisions: OD-164, OD-172

After [A-05-02](A-05-02-queue-core-and-arrival.md) (serialised schema).

## Goal
The waiting list is ordered as the clinic expects: by appointment time with late arrivals placed by arrival, walk-ins after every N booked or by arrival, queue numbers called in order with absent patients re-entering after the next one; reception adds a walk-in (past capacity if needed), marks an emergency with a reason, moves, skips, and the owner sets each doctor's walk-in rule and default room.

## Plan
1. **Contracts** — `POST /queue/walk-ins` (client id, chart, doctor, branch; `no_shift_now`), `POST /queue/entries/:id/emergency` (reason key `pain | trauma | bleeding | other`), `/move` (up, down, to position), `/skip`; `QueueSettings` per doctor × branch (walk-in rule `every_n | arrival`, N 1–10, default room) with `GET`/`PATCH /queue/settings`; `DayQueue` entries gain `overCapacity`, `emergency`, `late`.
2. **Database** (expand only) — `queue_setting` (tenant, doctor member, branch, rule, n, default room): FORCE RLS, isolation case; walk-ins are appointments with source `walk_in` and a number from the occurrence counter past capacity.
3. **API** — `orderQueue()` pure (slot mode: time, late > 10 min by arrival, walk-in every N or by arrival; queue-number mode: number, passed-while-absent after the next waiting; emergency first; a manual position kept until the patient leaves waiting); the board read sorts through it; permission `queue.setup.manage` (owner; support read); audit `queue.walk_in`, `queue.emergency` (reason key), `queue.moved`, `queue.skipped`.

Tests written first: order-function unit tests (N = 1, 2, 10, arrival mode, late arrivals, queue numbers, absent patient, emergency, manual moves surviving a new arrival) (5, 6, 8); walk-in numbers past capacity «فوق السعة», `no_shift_now`, a doctor with two shifts uses the current one; settings validation and route matrix; isolation case; audit rows.
Estimated hand-written lines: ~3,900.

## From A-05-01
Rows: «الدور اليوم» emergency and order; «مراجع بدون موعد» doctors in a shift now (`GET /queue/walk-in-options` with `ahead`, `placeAfter`, `nextNumber`, `overCapacity`; I13) and `POST /queue/walk-ins` (with a new chart in one transaction, 409 `no_shift_now`); «إعدادات الدور» (`GET /queue/settings`, the doctor and branch PATCH routes, `appliesFrom`). Criteria 33 (order menu), 36 (passed number), 38, 44 (G16, G17).
Names: settings are `GET /queue/settings` with two PATCH routes (`/queue/settings/doctors/:memberId`, `/queue/settings/branch/:branchId`), not one `PATCH /queue/settings`; walk-ins `POST /queue/walk-ins` and `GET /queue/walk-in-options`. The contract wins where the plan above differs.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~3,900 + walk-in options ~120 + split settings routes ~60 = **~4,100**.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Isolation suite: —
- Reviewer and security reviewer findings: —

## Notes for the next session
- Walk-in registration of a new chart reuses A-03's register path (client id, duplicates); no new chart route.
