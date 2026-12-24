# A-11a-04 The patient's account and the booking engine (API)

Status: Planned · Tier: T0 (authentication, public writes, tenancy/RLS, patient data, migration, permissions) · Branch: `feat/A-11a-04-booking-engine` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 16–29, 32–34, 36–41, 45, 52, 53, 59–61, 64, 65 in the API · Requirements: SCH-12, SCH-13, SCH-17, PAT-15, PAT-19, PAT-22, PAT-32, PAT-34, MSG-04 · Decisions: ADR-0016, ADR-0036, ADR-0063, OD-266, OD-279
Needs: A-11a-02 and A-09-02 to A-09-04.

## Goal
A person with a proven phone books, moves and cancels for themselves or their family, into the same calendar and queue reception uses, and nobody is ever booked twice.

## Plan
**Part 1: the account.** The patient principal, session and database role; persons, consent versions; sign-in on A-09's proof, the birth year on a new device; policies on a person's linked charts.
**Part 2: booking.** Holds, extension, review, confirm by client id, limits, a new chart or a linked one, sources, the shown fee.
**Part 3: approval and changes.** Requests, accept, decline, the system's end, moves with the old time kept, cancel, the day's view.
**Part 4: the clinic's side.** Similar charts, join and keep, stopping a chart's online booking, marks, holds in the calendar, events and notices of A-09.

New tables: clinic tables with FORCE RLS, classification and isolation cases (chart links, request data, online origin); global ones with policies on the person (account, persons, devices, consents) or none beyond the service (holds, without personal data). Permission key: `booking.requests.decide`.

Tests written first: 50 parallel bookings of one time by web and reception, one wins; reception books over a hold; replay by id; the deadline to the minute; both ends of a request by a fake clock; a move accepted, declined and unanswered; each limit; holds without cookies up to the cap; the original cancelled while a move waits; a joined chart whose phone differs stays closed; a used proof; a stranger cannot exhaust another phone; another account's appointment is 404; a patient session on staff routes and the reverse; the similar chart never in a public answer; the leak test; isolation cases for the second policies.
Estimated hand-written lines: ~9,000 (above ADR-0032 as proposed to the owner, OD-279).

## From A-11a-01
Every row of the [contract](../specs/patient-app/A-11a-screen-contract.md) owned by A-11a-04, and its table of the existing API.

## Stopped at
Not started.

## Notes for the next session
A-11b books through these routes: keep them free of anything only a browser has. Every reader of an appointment's status must meet `approval: waiting` (check-in, reminders, reports of A-12, needs-moving).
