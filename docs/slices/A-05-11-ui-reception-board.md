# A-05-11 UI code 1a: «الدور اليوم»

Status: Done (#240, 2026-12-03) · Tier: T1 · Branch: `feat/A-05-11-ui-reception-board`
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

## Built
- `packages/web-shell/src/queue/`: `board-page.tsx` (the page, F1–F4, summary, live through `RealtimeProvider` + `useRefetchOnSignal`, polling every 15 s without the socket), `board-card.tsx` (`QueueCard` per doctor with its notice), `view.ts` (card → component props), `use-board.ts` (every press: busy, draw the answered card and move the day's summary by it, refusals in words), `use-answers.ts` and `dialogs.tsx` (arrival ticket, emergency, order, no-show, back to waiting, delay), `search.tsx`, `screens-strip.tsx`, `print-sheet.tsx` (a ticket or the doctor's list, print only), `data.ts`, `text.ts`.
- After A-05-12 merged: the board mounts its `LocalScreenHost` (the tier-1 window drawn from the day the board holds) and the strip's first row is «شاشة هذا الجهاز» («مفتوحة» while its hellos come, else «مغلقة»; «فتح الشاشة» and its test; criterion 18, G12).
- `queue` i18n namespace; `/queue` route and «الدور اليوم» in the menu (`queue.view`); `common.navQueue`.
- e2e: the ninth seeded clinic (`scripts/seed.ts`), `scripts/seed-a05.ts` (a queue doctor working 00:00–24:00 so the journeys run at any hour, today's first four numbers), `tests/clinic-web-a05-board.spec.ts`; the e2e backend now runs Centrifugo (the API tests' container, the previews forwarding `/connection/websocket`), so live updates are checked against the real relay.

## Differences from the drawing
- The comparison with `A05Board` in the Shifa design project could not be made from this cloud session (no access to the design project); the screenshots (light and dark: day, ticket, called, waiting, emergency, raced) are for the owner's comparison.
- «رقم فائت» and «ترتيب يدوي» show as words in the row's arrival line: `QueueCard` has no mark kinds for them (A-05-10).
- A shift that ends at midnight reads «00:00–24:00», as the working hours write it.

## Locked test changes
- `test/a05-board-actions.test.tsx`: the `Sent` type became an interface with the three optional fields (`commandId`, `deviceTime`, `expectVersion`) and the `/next` body is cast to it: `Record<string, unknown>` failed typecheck (TS4111, index-signature access) and lint (`consistent-type-definitions`). No assertion changed.

## Stopped at
Built, e2e green; review and PR.

## Evidence
- Page tests: `vitest run test/a05-board` — 5 files, 56 tests passed (contract fixtures parsed by the real schemas, every state, every action, card menu, search).
- e2e (real API, PostgreSQL 18, Centrifugo): `playwright test tests/clinic-web-a05-board.spec.ts` — 3 passed: (1) arrival to done, each press seen in the second browser within 2 s; (2) walk-in and emergency first; (3) two presses at once, one called, the other told. Every screen axe clean in light and dark.
- `verify` (fast, affected): see the PR; CI runs `verify (full)`.
- Screenshots: 12 (6 screens × light/dark) with `E2E_SHOTS`, outside the repository.
- Reviewer findings: 1 blocking, fixed (a held F key repeated «التالي»: repeats and modifier chords are now ignored, `test/a05-board-draw.test.tsx`). Non-blocking fixed: a read older than a press no longer overwrites the drawn card (`newestCards`, and `draw` keeps a newer card); the `screens` signal refetches the strip; the search no longer re-sends on every render (`writes` memoised), its «حضر» waits while the card is busy, and one letter of a name is not sent. Others in `docs/backlog.md` (search for read-only roles, contract rows handled differently, notices that never expire, a dark TV on a quiet board).
