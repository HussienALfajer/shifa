# A-10-03 Voice settings, call results and the call log (API)

Status: Done (#335, 2026-12-24) · Tier: T0 (tenancy/RLS, migration, device-token routes) · Branch: `feat/A-10-03-voice-settings-results-and-log` (built in a project thread, on its own branch)
Spec: [A-10](../specs/scheduling/A-10-voice-calling.md), criteria 2–6, 20–28, 30–33, 36, 40–42 · Requirements: VOX-15, VOX-24, VOX-25, VOX-27, VOX-29 · Decisions: ADR-0015, ADR-0059, OD-264, OD-270
Needs: A-10-02.

## Goal
The API holds what each branch says and how loud, tells every screen within 5 s, records what each screen did with each call, and answers the log.

## Plan
**Part 1: settings.** One voice document per branch (settings, periods, phrases, per-screen sound) saved together against `expectedUpdatedAt`; suggestion and period functions shared with the page; mute with its end; entitlement `queue.voice` on in every plan; signal `voice`; audit.
**Part 2: the screen read and results.** `voice` and the calls' `phraseKey`, `undone`, `reported` in `GET /screen/state` and the offline snapshot; every call under 60 s old; results once per screen and call; `confirm` with its cause on the card; sound state per screen; the sound test.
**Part 3: the log.** Today's calls with results, totals, unheard only, a doctor's own.

New tenant tables with `tenant_id`, FORCE RLS, classification and isolation cases: voice settings, room phrases, call results.

Tests written first: periods (midnight, edges, overlap); suggestions with and without «رقم», both digit forms; `stale`; a mute that ends by a fixed clock; leak test of the screen read; one result per screen and call, another screen's call refused; 15 s without a result and each cause; not expected in quiet time, muted, off; test excluded from the log; doctor sees own; entitlement off; permission matrix; isolation cases.
Estimated hand-written lines: ~5,500 (above ADR-0032 by the owner's choice).

## From A-10-01
Every row of the [contract](../specs/scheduling/A-10-screen-contract.md) owned by A-10-03, and its table of what was found in the existing API.

## Stopped at
Built (2026-12-24).

## Decisions
All by Claude (delegated).
- **Who speaks when nobody said**: the earliest paired live screen, and the reception's window only while no screen is paired. Pairing writes it down (first `speaks`, later ones not, a screen paired again keeps its own), so unpairing the first screen never makes another speak by itself.
- **"Ought to have been heard" is stamped on the call** (`queue_call.voice`: `due`, `none`, `late`) when it is made. A setting changed later, or a mute put after it, does not rewrite what the log says of it.
- **`confirm` belongs to the patient in the room**: it is null when the last call was another's, was undone, or voice is off. It ends with a late result, a heard recall or the next call.
- **The remedy** (`cause`): no speaking screen connected, then sound blocked, then no answer.
- **An offline call brought in late** is `late`: no screen says it, `reported` is true for all, and its results may still arrive with the offline command's id.
- **The entitlement is asked inside the transaction** (`featureOn` of the entitlements module) where no session stands behind the read (a paired screen).
- **What touches every doctor's calls** (mute, the window's results, the sound test) is refused (403) to a member held to their own queue, as the spec's permissions table says (owner, receptionist, assistant), though a doctor holds `queue.manage` for their own.
- **`speaks` worked out stays worked out**: the page sends back what it read, and a default is not stored as a choice; so the window stops when a screen is paired and speaks again without one.
- **A changed voice sends the reception device for a fresh snapshot**: the offline cursor carries a mark of the voice and answers 410 when it differs, which the client already follows.
- **The board's `voice`** answers `enabled: false`, not null, without the entitlement; the window says how its sound is every 60 s, results or none.
- **The TV and the reception window as they are now** already leave out calls taken back and brought in late; everything they say and show of sound is A-10-04's.

Changes of the [contract](../specs/scheduling/A-10-screen-contract.md), marked "A-10-03" there: names of the reception's window are null; `lastCall` gains `callId` and `phraseKey`; the board's `voice` gains `mutedByName` and `window`; the log's items gain `state`, the log `timeZone`.

## Database
Migrations `20261224133930_a10_branch_voice` and `20261224133934_a10_branch_voice_policies`: tables `queue_voice`, `queue_voice_room`, `queue_voice_screen`, `queue_call_result`, column `queue_call.voice`. The entitlement `queue.voice` is on in the three plans.
Deploy: replace the running instances together with the migration. An instance that does not know the key `queue.voice` refuses every plan-limit check once it sees it in `plan_feature`.
Rollback: delete the three `queue.voice` rows of `plan_feature` first (lift FORCE RLS for it as the migration does), or the earlier build does not start. The tables and the nullable `queue_call.voice` may stay.

## Evidence
| Criterion | Proven by |
|---|---|
| 2, 25 (rules) | `packages/contracts/test/voice-rules.test.ts`: suggestions with and without «رقم», both digit forms; periods over midnight, at their edges, overlapping |
| 2–4, 25–28, 30, 31, 33, 36, 38, 42 | `apps/api/test/voice/branch-settings.test.ts`: defaults, save, `stale` with the document now, reasons at the field, renamed rooms, shared phrases, corrected volumes at the screen, mute and its end by a fixed clock, entitlement off, audit |
| 21–24, 32, 33, 40, 41 | `apps/api/test/voice/call-results.test.ts`: one result per screen and call, another screen's call ignored, 15 s and each cause, not expected in quiet time, muted and off, undone, late, the sound test, the log with its totals, a doctor's own calls, the report limit |
| Isolation | cases for the four tables in `packages/db/test/isolation/cases/queue-voice.ts`; route matrix, support matrix, table access, privileges |
| 14, 15 (the TV of today) | `packages/web-shell/test/a05t-tv.test.tsx`: a call taken back is neither flashed nor listed |

- `verify` (2026-12-24, after merging A-12-02 and A-09-02): every step passed; its type check ran out of memory in the cloud session, so typecheck, lint and tests ran again one package at a time: 49 of 49 tasks, API 3,014, db 1,212 and web shell 2,222 tests. The browser journeys run in CI.
- Reviews (`reviewer`, `security-reviewer`): nothing blocking. Fixed, with tests: a default stored as a choice by a save; a closed window still «on»; a doctor could mute the branch or answer for the window; the offline voice went stale; the audit row said how many were sent, not what changed; a sound test in silent time had no test. Fixed without one: the day's calls were read over the branch's whole history; 50 signals from one report; a screen's new selection made it look silent.
- Deferred to [backlog](../backlog/README.md): a screen whose sound flaps signals the board each time.

### Locked test changes
None were locked (built in a project thread). `screen-state.test.ts` expected five calls after six within a minute; the read now returns all six (contract, "Existing API"). The queue's lists moved to companion files for the 400-line rule (`table-access.queue.ts`, `openapi.paths.screens.ts`).

## Notes for the next session
- A-10-04: `voice`, `playList` and the rooms' `phraseKey` are in the offline snapshot; `StoreMeta.voice` keeps the first, the play list is not stored yet. `ScreenState.lastCalls` can hold 50: draw `stripCalls()`.
- A-10-04: `POST /queue/screens/:id/test` now needs a body (`{}`, or `{ sound: true }`).
- A TV or page still open on the earlier version flashes calls taken back, and its screen test answers 400, until it reloads.
- A-10-04: the TV's `SIGNAL_KINDS` has no `voice` yet: add it for criterion 27's 5 s.
- A-10-04: turn `waiting` into `unconfirmed` at `confirmBy` by server time, then read again; the signals are `voice` and `call_result`.
- A-10-05: `voicePeriods()` and `suggestedPhrase()` of `@shifa/contracts` answer the page as they do the server.
- A-11b: a destination's words are `VOICE_PHRASES` by `phraseKey`.
