# A-05-11 UI code 1a: «الدور اليوم»

Status: Planned · Tier: T1 · Branch: `feat/A-05-11-ui-reception-board`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «الدور اليوم», its dialogs and the screen status strip; criteria 1–12, 20, 31–37 on screen

After A-05-02 to A-05-06 and A-05-10. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Reception runs the online day from «الدور اليوم»: a card per doctor, arrival from the card, «التالي» with undo, recall, call a patient, back to waiting, emergency, order, delay, room for the day, no-show and its undo, the summary and today's search, live from other devices, with each screen's status.

## Plan
Contract rows of `A05Board` checked against the built API first (a mismatch fixed in the API, never the client); the e2e seed gains a day of arrivals and walk-ins (synthetic generator); `queue` i18n namespace; «الدور اليوم» with every state of its board (reception, queue numbers, before, ended, nobody waiting, no shifts, loading, error, busy, called with undo, raced, read-only, support); the emergency, delay, order, no-show and ticket dialogs; the summary (I2), search (I3), card menu walk-in link (I4), long-wait and recall marks (I5, I6), keyboard keys (I7), undo (I8), screen test (I9); realtime through the A-05-05 client.

Tests written first: page tests per state and action; Playwright journeys against the real backend: arrival to done, emergency, two presses at once; a two-browser check of ≤ 2 s updates; axe light and dark; screenshots compared with the drawings.
Estimated hand-written lines: ~2,900.

## From A-05-01
Screen `A05Board` (22 states) and its dialogs; improvements 1–9; spec criteria 31–37; contract section «الدور اليوم».

## From A-05-10
`QueueCard` in `@shifa/ui`: data in (`waiting`, `booked`, `inRoom`, `marks` as typed kinds, `waitedMinutes` for the long-wait mark, `recallCount`), presses out (`onNext`, `onRecall`, `onEditDelay`, `onArrive`, `onUndoNoShow`, `onRowAction`, `onCardAction`, `onRoomChange`); `busy` while the server answers; `shortcut` is announced only, the board binds F1–F4; `headingLevel` to fit the board's outline. Decide when to pass `ended` (backlog: «QueueCard after the shift end»).

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Screenshots: —
- Reviewer findings: —
