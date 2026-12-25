# A-11a-04 The patient's account and the booking engine (API)

Status: Built (2026-12-25) · Tier: T0 (authentication, public writes, tenancy/RLS, patient data, migration, permissions) · Branch: `feat/A-11a-04-booking-engine` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 16–29, 32–34, 36–41, 45, 52, 53, 59–61, 64, 65 in the API · Requirements: SCH-12, SCH-13, SCH-17, PAT-15, PAT-19, PAT-22, PAT-32, PAT-34, MSG-04 · Decisions: ADR-0016, ADR-0036, ADR-0063, OD-266, OD-279, OD-289, OD-290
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
Estimated hand-written lines: ~9,000 (above ADR-0032 by the owner's choice, OD-279).

## From A-11a-01
Every row of the [contract](../specs/patient-app/A-11a-screen-contract.md) owned by A-11a-04, and its table of the existing API.

## Built
- **Database.** Role `shifa_patient` (login, `DATABASE_URL_PATIENT`, `createPatientDb()`): the account's own rows, one clinic at a time. NOLOGIN `shifa_link` owns three narrow cross-clinic functions: the clinics of an account (ids), its number of active bookings, and the clinics with requests that are due (ids). Six migrations, `20261225013016` to `20261225021123`.
- **`patient-account`:** sign-in on A-09's proof, sessions (30 days, `__Host-` cookie), persons, consents. **`online-booking`:** holds, review and confirm, «مواعيدي», moves and cancellations, requests and their end, similar charts, stopping a chart.
- A patient's right to an appointment is read as `shifa_patient` first; only then is the clinic's work done, in a scope of that clinic (`patientScope()`) whose actor is the patient or the system, never a member.
- Every reader of a status met `approval`: check-in, no-show, reminders, delay messages, needs-moving, invoices, reports, the export and «إرسال مرة أخرى» leave a waiting request alone.

## Decisions made while building
- A hold is locked with the doctor's other holds, and an account with an advisory lock, so the shift's limit and the account's limits hold under any number of requests at once. The order is always account, hold, doctor, appointment.
- Limits count the chart's bookings or those this account made for the person, so a second chart gives nobody more. A booking the clinic made counts and is not named (OD-290).
- The deadline is kept on each booking: another rule is for new bookings only (criterion 14).
- An accepted request stands as `booked`, so the patient still confirms it when reminded.
- An asked move is its own row; accepting it ends that row (`move_ended`) and gives its time to the first in one transaction.
- Joining keeps the person's link only when the chart's phone is the proven one and the birth year agrees; otherwise the account keeps that appointment alone.
- 8 unproven holds for a doctor and day (OD-289).
- Changes to the contract are in its rows: `updatedAt` in place of `version` on appointments, requests and the chart; `attemptsLeft`, `clinicPhone`, `bookingLimit`; `appointment_id_taken`; the nearest times with `queue_full`.

## Rollback
Turn the code back first: the older API never reads the new tables and columns. The migrations only add, except that they widen checks and enums (sources, actors, reasons), so older code cannot show rows that patients made: before going back, stop online booking and let no online booking stand. Do not drop the tables; a later migration removes them if the feature is given up.

## Evidence
- Slice tests (`apps/api/test/online-booking/`): `holds`, `booking`, `changes`, `requests`, `sign-in`, `access`: 53 passed. Fifty at once for one time (25 on the web, 25 by reception): one booked, 49 answered `slot_taken`. Twenty numbers at once: 1 to 20.
- As in A-09-04 the tests' list came first and the tests after the code.
- EVIDENCE_REVIEW

## Notes for the next session
- **A-11a-05:** a card with `approval` is not offered «حضر», offline either; the server refuses it. History lines already say «المريض · ويب» and «المريض · التطبيق». `nearest` is filled on one appointment, not in the list. The result of a number may differ from the held estimate.
- **A-11b-04:** the app sends `x-shifa-client: app`; its bookings carry the source `app`. `appLink` and the push of request answers are ready for it. `chart_link` links appointments, never the file.
- **First deployment:** the role `shifa_patient` and `DATABASE_URL_PATIENT` (backlog, «Production database roles»).
