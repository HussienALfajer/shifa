# A-11b-06 UI code 2: the medical file and the clinic's side

Status: Done (#356, 2026-12-25) · Tier: T0 (patient clinical data on screen) · Branch: `feat/A-11b-06-ui-file-and-clinic` (a project thread uses its own)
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

## Decided while building
- **The journeys drive the app's own requests** (`e2e/support/app.ts`: the headers, tokens and commands the app sends) against the real backend, the clinic's web and the public page. The app's screens are tested in `apps/patient-app` on the same answers; no Flutter app runs inside Playwright.
- **Each paper is kept under the link it came by**, so ending one link erases its papers alone. When the family's charts change, the list and the health answers are read again at once.
- **A consenting adult's own health answers** leave the relative's phone with the consent, and are never shown without an open file.
- **A paper's hash is checked twice:** when it arrives and when the kept copy is opened.
- **A phone that gives no clear answer about its lock** leaves the file shut; a phone without a lock opens it.
- **A shared paper** lies readable in the app's cache until the next one, a withdrawal, the end of the session or the next start.
- **«احجز المراجعة»** opens the search on the doctor's name for the same person: a paper carries no address of its doctor's page. The drawing leads to the booking board.
- **The deletion page keeps the proof's id for an hour at most** (OD-294).
- **The wrong-doctor case (OD-293)** is the server's `allowed`; the clinic's screens follow it without a rule of their own.

## Evidence
`apps/patient-app/test/screens/{file,health}_test.dart` and their pictures (phone, dark, small phone at twice the text) · `packages/web-shell/test/a11b-*.test.tsx` · `apps/booking-web/test/delete.test.ts` · `e2e/tests/patient-app-a11.spec.ts` (a prescription waits, is shown, opened and hidden; the summary sent and withdrawn; a father's consent at reception and its end; an account deleted on the web by a reception's code; the note's text nowhere) · `apps/patient-app/test/store_listing_test.dart`. With A-11b-04 and A-11b-05 in: the app 977 tests, all 177 earlier browser journeys and the three of A-11b-05, `pnpm verify`.

## Review
Critic, reviewer and security reviewer, 2026-12-25; every blocking finding is fixed: the health answers that outlived a consent, a file not read again after a link, a paper told «not opened» after an earlier version was, answers arriving after sign-out, a health answer whose clinic was not reached, a cut name on the pharmacist's view. What was left is in the [backlog](../backlog/README.md).

## Stopped at
Done, but for what only the owner can do ([release](../process/patient-app-release.md)): the app's identity and key and so the signed APK (OD-285), the cold start of criterion 32 on a real cheap phone, the legal review of the privacy text, and a try of the lock, a PDF and the share sheet on Android 10 and on a newer one.
