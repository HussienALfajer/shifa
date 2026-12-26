# A-11a-05 UI code 2: booking, «مواعيدي», requests and marks

Status: Done (#354, 2026-12-25) · Tier: T0 (public writes and patient data on screen) · Branch: `feat/A-11a-05-ui-booking-and-requests` (a project thread uses its own)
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
Built (2026-12-25).

## Decisions
All by Claude (delegated).
- **Site:** the booking and «مواعيدي» are client components of their own entry (`@shifa/ui/booking`, `@shifa/i18n/browser`), so the clinic's and doctor's pages stay as light as they were. The proxy lists the patient's routes one by one and carries the API's two `__Host-` cookies on them alone.
- **Kept on the device:** an unfinished booking (`src/client/draft.ts`), read for an hour at most, erased once booked, on the way out and by the next visit after that hour (a closed browser erases nothing by itself). Signed out in one tab, the others forget the account when they are looked at. No name, phone or code in an address; the appointment's id stands after `#`.
- **A lost answer is not a refusal:** the same id goes again, and the server answers the same. Before a new time, a review or the end of the held time, the page asks whether that id was booked, and goes on only once it knows. Only 401 means signed out; a busy server means nothing.
- **Not in the drawings:** «مواعيدي» asks for the privacy text by the caption «بالمتابعة توافق على سياسة الخصوصية»; the page inside Facebook's browser says that names are typed again in the real one; a number whose expected hour has passed is named without the hour; a result that waits is read again when the page is returned to.
- **Free time:** what the asking device holds itself is free to it (its own proof cookie), so a patient who goes back finds the time they chose. Another time chosen during the code asks for a new code, since the proof stretches only the hold it was asked with.
- **Contract:** the free-time read says `needsApproval`, so a move says beforehand that the clinic answers first; cards of the calendar and the queue, and the chart, say `similar` to who decides requests.
- **Clinic:** the first of the four reasons of a refusal is chosen beforehand, worded as the patient reads it. A chart that already has a visit leads to A-03's merge. «ينتظر موافقتك» is a mark beside «محجوز» in the day's list, because the narrow column cut the drawing's words after the type.
- **Bell:** since A-11a-04 its notices are also of who sees appointments and of doctors, so the bell now shows for them.

## Evidence
- `apps/booking-web`: every state of `A11Book` and `A11My` in a phone's Chromium against the built site, axe and RTL each (`booking`, `booking-stops`, `mine`), and `safety`: no second booking after a lost answer, and nothing of an account left on a shared phone.
- `packages/ui`: BookingSteps, BookingSummary, QueueCard and CalendarGrid marks: 102 browser tests, with axe.
- `packages/web-shell`: `a11r-contract`, `a11r-requests`, `a11r-marks`.
- `e2e/tests/public-booking-a11.spec.ts`, on the real backend with the stand-in of WhatsApp: a time, a number for a child, a move, a cancellation, a request joined to a similar chart and accepted, a move declined. **A new patient books in 16 seconds** at 200 ms a letter with 1.5 s before each press, WhatsApp's own time left out (goal: 120 s). Another device reads nothing.
- Reviews: critic (15 claims, 13 fixed), reviewer (3 blocking, 6 others: all fixed), security (2 medium, 3 low: all fixed). Chunked bodies are cut at 16 KB by `proxyClientMaxBodySize`.
- The slice's tests were written with each part, before the parts after it.

## Notes for the next session
- The bell already words the online and verification notices (A-11a-04, merged with A-09-06), without a drawing of their own: check them against `A11Marks`. A group of requests leads to the calendar until «طلبات الحجز» exists. `hasNotices()` in `web-shell/src/messaging/reception-data.ts` still hides the bell from a doctor who sends no messages, though the server now has notices for them.
