# A-11b-06 UI code 2: the medical file and the clinic's side

Status: Planned · Tier: T0 (patient clinical data on screen) · Branch: `feat/A-11b-06-ui-file-and-clinic` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 5, 6, 10, 12, 17, 20–27, 31–33, 35, 41, 42, 48–50, 53–56, 61, 64–70, 74 on screen · Decisions: ADR-0046, ADR-0047, OD-276, OD-277, OD-281
Needs: A-11b-02 and A-11b-04; the release part needs A-11b-03 only. Runs beside A-11b-05.

## Goal
A patient opens the prescription at the pharmacy, and the doctor and reception decide what is shown and to whom without leaving their work.

## Plan
**Part 1: the file:** list, document with its hash checked, pharmacy view, summary, attachment, share, lock.
**Part 2: health answers, sharing, who opened.**
**Part 3: clinic web:** «ما يراه المريض», the section at issue, settings, «حساب المريض» with consent and the three ways after failed tries, self-recorded arrivals, the code on the waiting-room screen.
**Part 4: the public deletion page and the full journeys;** the budget of criterion 32 measured; the store listing's text and the signed APK for our site.

Tests written first: each state against the approved drawing (goldens, browser screenshots, axe, RTL); a document whose hash differs is not shown; a withdrawn one disappears; the note's text nowhere; journeys on the real backend: a prescription issued, opened and hidden; a father's consent at reception and its end; an account deleted on the web without WhatsApp.
Estimated hand-written lines: ~9,000 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Boards `A11bFile`, `A11bHealth`, `A11bAccount`, `A11bRelease`, `A11bIssue`, `A11bAppSettings`, `A11bArrival`, `A11bIdentity`, `A11bDelete`, `A11bTv`.

## Stopped at
Not started.

## Notes for the next session
The deletion page lives in `apps/booking-web`, made by A-11a-03. If A-11b-05 is not merged, the file is reached through the shell's tab with a test session.
