# A-11a-05 UI code 2: booking, «مواعيدي», requests and marks

Status: Planned · Tier: T0 (public writes and patient data on screen) · Branch: `feat/A-11a-05-ui-booking-and-requests` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 16–29, 32–41, 45, 52, 53, 56–60, 64, 65 on screen · Decisions: ADR-0046, ADR-0047, OD-279
Needs: A-11a-03 and A-11a-04.

## Goal
A patient books in under two minutes from a link, and reception accepts, declines and joins charts without leaving its day.

## Plan
**Part 1: booking** in `apps/booking-web`: the four steps with BookingSteps and BookingSummary, the hold, the code, the limits, the result.
**Part 2: «مواعيدي»**: list, move, cancel, waiting and declined, the day's view, sign-out.
**Part 3: the clinic**: «طلبات الحجز», comparing charts, marks in the calendar, queue, appointment, chart and bell.
**Part 4: the full journeys.**

Tests written first: each state against the approved drawing, axe and RTL at phone sizes; a lost line at confirm; the browser closed during the code; another device sees nothing; journeys on the real backend with the fake gateway: a time, a number, for a child, with approval, a move, a cancel, a similar chart joined; a booking in under two minutes by a script's clock without the wait for WhatsApp.
Estimated hand-written lines: ~8,500 (above ADR-0032 by the owner's choice, OD-279).

## From A-11a-01
Boards `A11Book`, `A11My`, `A11Requests`, `A11Marks`, `A11SheetComponents`.

## Stopped at
Not started.

## Notes for the next session
- The bell already words the online and verification notices (A-11a-04, merged with A-09-06), without a drawing of their own: check them against `A11Marks`. A group of requests leads to the calendar until «طلبات الحجز» exists. `hasNotices()` in `web-shell/src/messaging/reception-data.ts` still hides the bell from a doctor who sends no messages, though the server now has notices for them.
