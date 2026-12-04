# A-05-14 UI code 1b: walk-ins and arrival in A-04's views

Status: Planned · Tier: T1 · Branch: `feat/A-05-14-ui-walk-in-and-arrival`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «مراجع بدون موعد» and arrival; criteria 2–7, 13, 38, 39 on screen

After A-05-11 (it opens from the board). Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Reception adds a walk-in in under 30 seconds (search by the last phone digits or quick registration, a doctor in a shift now with its place, the ticket printed) and marks arrival and no-show from A-04's list view and appointment detail, whose history shows times, actors and devices.

## Plan
Contract rows of `A05WalkIn` and `A05Arrival` checked against the built API first; the walk-in drawer with every state (search, chosen, quick registration, similar chart, over capacity, saving, saved, no shift now, shift ended before saving) and the place preview (I13); A-04's list view gains the arrival column and reprint; the detail gains «حضر», «لم يحضر», its undo, the no-show count and the history with devices; the no-show count in booking and the chart card.

Tests written first: page tests per state; Playwright journeys against the real backend: a walk-in from search to ticket, a new chart walk-in, arrival and no-show with undo from the detail; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~2,700.

## From A-05-01
Screens `A05WalkIn` (11 states) and `A05Arrival` (8 states); improvement 13; spec criteria 38, 39; contract sections «مراجع بدون موعد» and arrival.

## Built
- Contracts and API: `CalendarQueueNumber` gains `status`, `source`, `arrivedAt` (the list's arrival column for queue shifts) and `PatientAppointmentsCard` gains `noShowCount` (the chart card); both were missing from the screen contract's reads, found when the locked tests ran against the built API (`apps/api/test/queue/arrival-reads.test.ts`).
- «مراجع بدون موعد» (`packages/web-shell/src/queue/walk-in/`): a drawer over «الدور اليوم» opened from the board's button or a card's menu (`?walkIn=any` or the doctor's id); A-03's search with the no-show count; the quick registration sent with the walk-in itself (`newPatient`), A-03's duplicate check while typing, each similar chart offered («اختيار هذا الملف») and a new chart held until it is set aside; the doctors with their place (ahead, expected, delay, next number, over capacity), the unavailable ones disabled with why; the place line (I13); the type; «إضافة وطباعة التذكرة» / «إضافة دون طباعة» with a command id kept until answered; saved with the number, chart, source and ticket, reprint and «مراجع آخر»; no shift now; 409 `no_shift_now` said and the doctors read again.
- A-04's list (`list-view.tsx`): the arrival column, the status with the ticket number, «حضر» on today's rows (`queue.manage`) with the ticket dialog, the reprint, and «تفاصيل موعد …» on rows with controls.
- A-04's detail (`detail-queue.tsx`, `history.ts`): late arrival and another day explained, «حضر», «لم يحضر» asked once, «حضر الآن» (undo), the reprint, «تراجع: أعِده إلى الغرفة» (`queue.call`), the status with its number, «قبله · متوقَّع نحو», the no-show count, and every queue move in the history with the actor, «النظام», the device and the device's clock.
- The no-show count in booking's chosen patient and the chart's «المواعيد» card.
- Shared: `queue/use-arrival.tsx` (writes, ticket dialog, print, refusals in a toast), `queue/ticket-view.tsx`; `TicketDialog` exported.
- Journeys (4)–(6) in `e2e/tests/clinic-web-a05-board.spec.ts` on the ninth clinic's world.

## Differences from the drawing
- A list row with «حضر» or the reprint carries a «تفاصيل موعد …» tool: a RecordList row with controls is not a link, so the detail opens from the tool.
- The over-capacity callout's title has no «(30 من 30)»: `walk-in-options` does not carry the shift's capacity (the key `walkInOverTitleCount` is ready for it).
- The place line names who the walk-in follows and the rule; the drawing's «ثم محجوزَين» (the bookings after it) is not in the contract's `placeAfter`.

## Locked test changes
- `a05w-walk-in.test.tsx`: `sent.newPatient` read through a typed cast instead of an index signature (typecheck only, TS4111); no assertion changed.
- `test/render.tsx` (not locked): `field()` reads a label as a screen reader does (the `aria-hidden` required asterisk left out), so the required quick-registration fields are found by their names.

## Stopped at
All layers built; locked tests green; journeys (4)–(6) written. Next: e2e run, screenshots, reviewer, PR.

## Evidence
- `verify` (full): —
- Screenshots: —
- Reviewer findings: —
