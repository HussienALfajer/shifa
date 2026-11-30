# A-04-07 UI code 1, reception: booking, appointment detail, the calendar, «مواعيد تحتاج نقلاً» and the chart card

Status: Planned · Tier: T1 · Branch: `feat/A-04-07-ui-booking-and-calendar`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) screens «المواعيد», «موعد جديد» / «نقل», appointment detail, «مواعيد تحتاج نقلاً» and the chart card; criteria 1, 8–19 as seen on screen · Requirements: SCH-03, SCH-04, SCH-13 to SCH-16, SCH-18 · Decisions: ADR-0040, ADR-0046, ADR-0047, OD-155

First UI code slice of A-04, after every API slice (A-04-02 to A-04-05) and the component slice A-04-06 are merged. Two planned slices merged by the owner (2026-11-30), above the ~4,000-line budget by the owner's choice (ADR-0032); part 1 (booking) ends at a checkpoint before part 2 (calendar) opens its Drawers.

## Goal
Reception books a chart into a free slot or the next queue number in seconds, loses a race for a slot with a clear message and a refreshed grid, overbooks when allowed, and confirms, reschedules or cancels from the detail; the chart shows its appointments; exactly as the approved drawings show. Reception sees the day of every doctor of the branch and a doctor's week, books from an empty slot, and works the list of appointments to move; a doctor sees only their own calendar, on a phone too; exactly as the approved drawings show.

## Plan
### Part 1 — booking, detail and the chart card (checkpoint 1)
1. **Contract check** — every row of `A04Book`, `A04Detail` and `A04ChartCard` in the contract (`docs/specs/scheduling/A-04-screen-contract.md`) against the built API; a mismatch is fixed in the API on its own commit, never worked around in the client.
2. **Web** (`apps/clinic-web`, `packages/web-shell`): the booking Drawer «wide» (full page on a phone) with the A-03 patient search and quick registration, doctor and type (offered ones only), date, Time Input slot grid at the doctor's step or the queue occurrences with «الرقم التالي · ~الوقت», automatic room, note, source; every error by its row (`slot_taken` refreshes the slots, `outside_hours`, `shift_full`, overbook offered from `permissions[]`), offline (never saves silently), failed (safe retry with the same id), saved; reschedule in the same Drawer; the detail Drawer with history, confirm, cancel with a reason, `stale`; the chart card on «ملف المريض». i18n keys in Arabic; no name, phone or note in a URL, a log or the service worker cache.
3. **Flutter** — none.
4. **End-to-end** (Playwright, real backend): book a slot; two receptionists race for one slot (one gets «هذا الوقت حُجز للتو»); book a queue number; overbook. Screenshots of every state, light and dark, desktop, tablet and phone, compared with the approved drawings; axe on each screen.

Tests written first: the four journeys; a form test per contract error; detail and chart card states from the contract rows.

### Part 2 — the calendar and «مواعيد تحتاج نقلاً» (checkpoint 2)
1. **Contract check** — every row of `A04Calendar` and `A04NeedsMoving` against the built API; mismatches fixed in the API.
2. **Web**: «المواعيد» in the navigation for `appointments.view`; day view (column per doctor) and week view (one doctor) on the A-04-06 calendar grid and blocks, date navigation, «اليوم», doctor filter, times in the branch zone; blocks open the detail Drawer, an empty slot opens «موعد جديد» with its defaults; leave and closures shaded; every state (no hours, day off, closure, loading, error, own only, accountant read-only, support); «مواعيد تحتاج نقلاً» with cause, «نقل» (the reschedule Drawer) and «إلغاء», and its count in the navigation.
3. **Flutter** — none.
4. **End-to-end** (real backend): a doctor's leave moves bookings to «مواعيد تحتاج نقلاً» and reception moves one; a doctor sees only their own calendar on a phone. Screenshots of every state compared with the drawings; axe.

Tests written first: the two journeys; calendar states from the contract rows; needs-moving causes and actions.

Estimated hand-written lines: ~9,200 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (part 1 ~3,800, part 2 ~3,300; shared fixtures and journey set-up counted once); re-estimated at A-04-01 checkpoint 3.

## From A-04-01 (design slice, owner 2026-11-30)
- **Screens and states to build** (drawings on the "Proposals" page, rows in the [screen contract](../specs/scheduling/A-04-screen-contract.md)): `A04Book` (20 states), `A04Detail` (14), `A04NeedsMoving` (8), `A04ChartCard` (9), `A04Calendar` (19: list default for reception, day, rooms, week, month, print, closure, day off, no hours, read-only roles), on desktop, tablet and phone.
- **Spec criteria added:** 31–38 on the screens, including the WhatsApp message link, the call link, the confirmation channel, the needs-moving bar and menu count, the nearest move, and the chart card's full history.
- Re-estimated (2026-11-30): ~9,200 lines (+~2,100: list, room, month and print views ~750, booking additions ~350, WhatsApp, call and channel ~200, needs-moving filters and nearest move ~250, chart card rules and history ~300, more states and journeys ~250); part 1 ~4,700 (booking, detail, needs moving, chart card), part 2 ~4,500 (the calendar). Above the budget by the owner's choice (eight slices kept, 2026-11-30).

## Stopped at
Not started.

## Evidence
- Contract check: —
- Journeys and page tests: —
- Screenshots compared with the drawings: —
- Reviewer findings: —

## Notes for the next session
- Part 2 opens this Drawer from the calendar; keep its entry point a route-free component with `{ doctorId, date, start }` defaults.
- The waiting-room queue and arrival (A-05) add their states to these blocks; keep status styling in one map.
