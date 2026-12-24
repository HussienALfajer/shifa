# A-10-03 Voice settings, call results and the call log (API)

Status: Planned · Tier: T0 (tenancy/RLS, migration, device-token routes) · Branch: `feat/A-10-03-voice-settings-results-and-log` (a project thread uses its own)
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
Not started.

## Notes for the next session
None.
