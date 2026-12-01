# A-05-11 UI code 1: the reception day

Status: Planned · Tier: T1 · Branch: `feat/A-05-11-ui-reception-board`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «الدور اليوم», «مراجع بدون موعد», arrival, dialogs, screen status; criteria 1–13, 20 on screen

After A-05-02 to A-05-06 and A-05-10 are merged.

## Goal
Reception runs the online day from «الدور اليوم»: arrival from the board and from A-04's views, walk-ins, «التالي», recall, emergency, moves, delay, room for the day, no-show and its undo, live from other devices, with each screen's status.

## Plan
### Part 1 — contract check and the board (checkpoint)
Contract rows of the board, arrival and walk-in checked against the built API (a mismatch fixed in the API, never the client); the e2e seed gains a day of arrivals and walk-ins (synthetic generator); `queue` i18n namespace; «الدور اليوم» with every state (no shifts, before shift, empty, delayed, ended, loading, error, read-only), realtime through the A-05-05 client.
### Part 2 — actions and A-04 views
«مراجع بدون موعد» drawer (search or quick registration, doctor in a shift now, saved), emergency, delay and move dialogs, arrival and no-show in A-04's list view and appointment detail with history and devices, no-show counts in booking, detail and the chart card, the screen status strip.

Tests written first: page tests per state and action; Playwright journeys against the real backend — arrival to done, walk-in, emergency; a two-browser check of ≤ 2 s updates; axe light and dark; screenshots compared with the drawings.
Estimated hand-written lines: ~5,000 (part 1 ~2,400, part 2 ~2,600), above the budget unless the owner splits it.

## From A-05-01
Screens `A05Board`, `A05WalkIn`, `A05Arrival` and the board's dialogs, every state of their boards; improvements 1–9 and 13; spec criteria 31–39. Every contract row of these screens checked against the built API first.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~5,000 + improvements ~600 = **~5,600**, over the budget (see the re-plan in A-05-01).

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Screenshots: —
- Reviewer findings: —
