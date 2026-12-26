# A-11a-01 Design slice: every verification, public page and booking screen and the screen-to-API contract

Status: Done (#332, 2026-12-24) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-11a-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), section "Screens" (all of it), criteria 1–29 as seen on screen · Requirements: PLT-08, PLT-11, PLT-12, PLT-39, SCH-10 to SCH-13, SCH-17, PAT-15, PAT-16, PAT-19, PAT-22, PAT-31, PAT-32, PAT-34, MSG-04 · Decisions: ADR-0010, ADR-0040, ADR-0046, ADR-0047, ADR-0053, ADR-0056, ADR-0063, OD-264, OD-278, OD-279

First slice of A-11a: nothing of it is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-11a screen in Play, keeps or drops each gap answer and improvement knowing its cost, and a written [screen-to-API contract](../specs/patient-app/A-11a-screen-contract.md) follows, which A-11a-02 and A-11a-04 build and A-11a-03 and A-11a-05 draw from.

## Stopped at
Done. The owner approved every screen on 2026-12-24 with gap answers ف1–ف27, improvements 1–9, all kept, and five slices: criteria 30–65 of the spec. The contract is final; A-11a-02 to A-11a-05 have slice files. Next: A-11a-02, beside A-09.

## What is drawn
Page "Proposals" of both canvases, last row, under «A-11a»: the boards named in the contract, 32 on "Shifa Screens · Clinic web" and 4 on "Shifa Screens · Admin web". Approved boards are copied, not changed. New components on `A11SheetComponents` with every state: BookingDays, TimeButton, BookingSummary (with the hold's countdown), BookingSteps, DoctorCard, PaperRow, MapBox.

| # | Gap | Answer drawn | Criterion |
|---|---|---|---|
| ف1 | Order of the doctors | Nearest free time, then name | 30 |
| ف2 | A doctor in two branches | The branch first | 31 |
| ف3 | The browser closed while in WhatsApp | Booking goes on where it was | 32 |
| ف4 | Five minutes are short for some | «أحتاج وقتًا أكثر», 15 minutes in all | 33 |
| ف5 | Booking for someone else | The booker's own name too | 34 |
| ف6 | The link opened inside Facebook | «افتح في المتصفح» | 35 |
| ف7 | The price changes after booking | The shown one is kept; the clinic decides | 36 |
| ف8 | A move that needs approval | The old time stays until accepted | 37 |
| ف9 | How often a patient moves | Three times | 38 |
| ف10 | Reasons of a decline | Four, as the patient reads them | 39 |
| ف11 | Until when a similar chart is joined | The first visit | 40 |
| ف12 | When «طلبات الحجز» shows | Approval in use, or a request waits | 41 |
| ف13 | What publishing needs | Four checks | 42 |
| ف14 | What stopping the page does | Says so; bookings and address stay | 43 |
| ف15 | How long an old address redirects | 12 months | 44 |
| ف16 | Online booking switched off | Bookings and requests stay | 45 |
| ف17 | A doctor who is not listed | Sees each condition | 46 |
| ف18 | Photo and text in several clinics | One; agreement per clinic | 47 |
| ف19 | Two admins on one request | The first decision counts | 48 |
| ف20 | Papers on the admin's screen | Viewed, not downloaded | 49 |
| ف21 | A wrong branch address | Returned with a note | 50 |
| ف22 | A stopped doctor | Reads why; sends again once reopened | 51 |
| ف23 | A new privacy text | Asked at the next booking | 52 |
| ف24 | Cancelling a queue number | Until it is called | 53 |
| ف25 | The price of each type | The type's own service | 54 |
| ف26 | A request too near to be answered | From 3 hours ahead; a number at least 30 minutes | 64 |
| ف27 | A number that passed to someone else | The birth year on a new device | 65 |

| # | Improvement (all kept) | Source | Lines | Slices |
|---|---|---|---|---|
| 1 | Nearby landmark | Claude's own (addresses in Aleppo and Azaz) | ~30 | 02, 03 |
| 2 | «ماذا تحضر معك» per type | Claude's own | ~50 | 02, 05 |
| 3 | Share the appointment | Claude's own | ~20 | 05 |
| 4 | «احجز مرة ثانية» | Doctolib's repeat booking | ~40 | 05 |
| 5 | Nearest times after a decline | [Doctolib's next availability](https://facil-guide.pages.dev/en/guide/use-doctolib/) | ~40 | 04, 05 |
| 6 | «يُحجز الآن من الإنترنت» for reception | Claude's own (criterion 17 lets reception book over a hold) | ~70 | 04, 05 |
| 7 | Page visits and bookings | Claude's own | ~120 | 02, 03, 04 |
| 8 | Photo check before upload | Claude's own | ~80 | 03 |
| 9 | Licence already used | [False doctors on Doctolib](https://siecledigital.fr/2022/08/26/faux-medecins-doctolib/) | ~40 | 02, 03 |

Web research rests on search summaries, not on pages read in full. Also used: [RN-11 §1] competitors, [RN-06 §1, §2] holds and idempotency, [self-scheduling and no-shows](https://pmc.ncbi.nlm.nih.gov/articles/PMC9382371), [check answers](https://design-system.service.gov.uk/patterns/check-answers), [WCAG 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html).

## Re-estimate
Few and large, as the owner asked for A-08 (OD-264); above ADR-0032's budget, built and reviewed part by part.

| Slice | What it does | Tier | Lines |
|---|---|---|---|
| A-11a-02 | API 1: verification, papers, the public listing and page, address, branch place, online rules, public free time | T0 | ~8,500 |
| A-11a-03 | UI code 1: the public site, «الصفحة العامة», poster, rules, branch place, verification, profile, admin queue, components | T0 | ~9,500 |
| A-11a-04 | API 2: the patient's account, holds, booking, limits, approval, moves, joining charts, notices | T0 | ~9,000 |
| A-11a-05 | UI code 2: booking, «مواعيدي», requests, marks; the full journeys | T0 | ~8,500 |

02 and 03 need merged work only and run beside A-09. 04 needs 02 and A-09-02 to A-09-04. 05 needs 04, and 03's components. A-11b gets its own design slice and reuses 04.

## Evidence
- Owner's approval 2026-12-24 (decision card «أعتمد الكل»): all drawings, gap answers, improvements and slices
- Critic: one round, 25 findings, all fixed on the drawings: double bookings across boards, a queue number reviewed as a time, cancel rules of a queue, «موثّق» on a stopped doctor, missing states
- After it, two texts that promised a message were corrected: the platform's number never starts a chat, and a patient without opt-in gets none
- Reviewer on the contract: 26 findings; all taken. Joining a similar chart no longer opens it to the account; a request ends with its old appointment; queues are named by date and shift; approval leaves time to answer (ف26); a passed-on number asks the birth year (ف27); «ماذا تحضر معك» got its field. The last three were added to `A11Online`, `A11Book` and `A11My`
- Every desktop and phone state rendered locally without page errors or unfilled holes (420 on Clinic web, 52 on Admin web); tablets in their first state only, and the boards changed after the review in six renders. The canvas viewer itself could not be checked from the session

## Notes for the next session
The drawings live in the owner's account. The super admin's change of a clinic's address is one field on the clinic's approved page and is not drawn: A-11a-03 draws it and shows it to the owner first.
