# A-09-03 The message engine: events, texts, pacing and channels (API)

Status: Planned · Tier: T0 (patient data, tenancy/RLS, migration, billing) · Branch: `feat/A-09-03-message-engine` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 1–8, 10, 11, 14, 16, 32, 46 (what waits), 19 (pacing), 35, 38, 39 (the saved interval), 47, 54 · Requirements: MSG-01 to MSG-03, MSG-08, MSG-15, MSG-19, SCH-25 · Decisions: ADR-0003, ADR-0017, ADR-0036, ADR-0038, OD-12, OD-46, OD-268
Needs: A-09-02.

## Goal
A booking, move, cancellation, reminder, delay or installment becomes one true message at the right hour, by the first channel that works, or a waiting task when none does.

## Plan
**Part 1: events and texts.** Event switches, wordings with bounded placeholders, the shared `messageText`, one idempotency key per appointment, event and time; the state read again at sending; hooks in appointments, offline sync and the queue's delay.
**Part 2: timing and sending.** The scheduler (24 h, 2 h, quiet hours, spread after 08:00, branch zones), pg-boss per session, one at a time, gap, hourly cap, delay first, at most once; the ladder inbox → push → WhatsApp → task with delivery attempts; ticks matched by key, moving forward only; the FCM adapter, off without credentials.
**Part 3: delay, installments, follow-up interval.** Audience, `notify`, `told`, clearing; the reminder a day before and «لا تذكّر»; the interval saved from the visit, also after signing, and undone with its bundle. What waits when a clinic unlinks, a patient opts out, or the entitlement or a stop ends sending; the counts A-09-02 left at 0.

New tenant tables with FORCE RLS, classification and isolation cases: events, wordings, messages, attempts (12 months, then daily counts). Tasks are written here in their simplest form; their routes come in A-09-04.

Tests written first: every hour, zone and quiet-hour edge with a fake clock; moved, cancelled or finished before sending; each event once, also after offline sync; every ladder failure ends in the next channel or a task; the gateway killed loses nothing; a backlog after an outage is dropped, not sent late; no amount, type or file number in any text; refused texts; delay replacement and priority, those who cannot be reached; an installment paid, moved, voided or marked; leak test; isolation cases.
Estimated hand-written lines: ~8,500 (above ADR-0032 by the owner's choice, OD-269).

## From A-09-01
Every row of the [contract](../specs/messaging/A-09-screen-contract.md) owned by A-09-03. Texts carry the branch's phone; «العيادة» and «هاتف الفرع» are required placeholders. Backlog to close: template variable bounds, ERROR after a delivery tick, spread of the first sends after 08:00.

## Stopped at
Not started.

## Notes for the next session
The turn-is-near and called pushes start with A-11.
