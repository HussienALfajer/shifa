# A-11b-05 UI code 1: account, booking and the live turn

Status: Planned · Tier: T0 (authentication and patient data on screen) · Branch: `feat/A-11b-05-ui-account-booking-and-turn` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 1–11, 13–20, 27–31, 33, 34, 36–40, 42–47, 51, 52, 57–60, 62, 63, 71–75 on screen · Decisions: ADR-0038, ADR-0046, ADR-0047, OD-281
Needs: A-11b-02 and A-11b-04.

## Goal
Reem signs in, links her daughter, takes a number at home and is called to the right room.

## Plan
**Part 1: start and family:** sign-in, claim, birth year, charts found, consent by code.
**Part 2: finding and booking:** search, doctor, the booking steps on A-11a's routes, share and permission.
**Part 3: the day:** home, «مواعيدي», the live turn, self check-in, offline confirm and cancel.
**Part 4: notifications and settings:** the «مواعيد» channel, buttons with their 10 seconds, the ongoing turn, inbox, devices, battery guide, deletion.

Tests written first: each state against the approved drawing in goldens; airplane mode at a cold start; a cancellation inside and past its deadline; the store erased after sign-out, an ended link and an ended device; push in the emulator with receipts and removal; journeys on the real backend: sign in, link, take a number, near, called; a booking for a child; a consent by code.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Boards `A11bStart`, `A11bHome`, `A11bFamily`, `A11bSearch`, `A11bDoctor`, `A11bBook`, `A11bAppointments`, `A11bLive`, `A11bNotify`, `A11bInbox`, `A11bSettings`, `A11bSystem`.

## Stopped at
Not started.

## Notes for the next session
Real phones in Aleppo and Azaz are a check before launch, not before the merge (OD-52).
