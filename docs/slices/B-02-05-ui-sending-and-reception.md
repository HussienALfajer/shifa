# B-02-05 Screens: sending the plan, reception and booking

Status: Done · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 16, 20, 22, 23, 25 on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-05 · Requirements: DEN-30
Needs: B-02-03, B-02-04.

## Goal
The dentist sends a plan; reception sees what was accepted, calls and books.

## Plan
1. Preview and sending in the plan and in «ما يراه المريض», every state of the release.
2. Reception's plan, booking from it with the sum of the minutes.
3. «ردود جديدة من التطبيق» and its count on the home page.

Tests written first: journeys: sent, answered, handled, booked; a missed appointment frees the treatment; nothing of the chart on reception's screen.
Estimated hand-written lines: ~4,000.
Reviewers: `reviewer`, `critic`.

## From B-02-04
- **Moving an appointment booked from a plan:** when its length differs from its type's, pass `durationMinutes` (end minus start) to `GET /scheduling/free-time`, otherwise the page offers times that are too short (409 on saving).
- **Booking:** `planItemIds[]` and `durationMinutes` go together; `durationMinutes` alone is a 400. A 409 `item_booked` or `item_not_accepted` names the treatments in `itemIds`: read the plans again.
- **`GET /billing/plan-answers` and `GET /home`** may be polled with the background mark; there is no live signal.
- `DeskPlan.dentistMemberId` is null when the dentist left: choose another. `net` is absent for who sees no amounts.
- 409 `already_handled` carries `answerHandled` (`at`, `byName`).

## From B-02-03
- **Where it goes:** `packages/web-shell/src/clinical/plans/`; the card beside a plan is `sum-card.tsx` (its acts follow `plan.allowed`; `send` is not shown yet), one write at a time goes through `use-plans.ts` (`write`), which also tells a conflict.
- **An answer from the app** is said already (`answerApp`), and one that was for an earlier offer names that offer.
- **Never read the plans again under an open question:** a signature is of the offer it was drawn for (`onAsking` in `plans-tab.tsx`); a new dialog of a plan is opened from `plan-view.tsx`, so it is covered.
- **Test data:** the server of plans in `test/b02-plans-server.ts` answers `app` as never sent (`NOT_SENT` in `b02-plans-book.ts`) and `appointment: null`.
- The signature pad is `SignPad` of `@shifa/ui`.

## Decisions
The app:
- **«في تطبيق المريض» is a card under the sum,** once the plan was offered. Its buttons are the server's `app.allowed`; «اسحبها من التطبيق» stands beside «أرسل العرض الجديد» too, and asks first. Who may not send reads the state without a button; of a dentist who left it says who may.
- **The preview uses the app's own words** (`plan_words.dart`: «السن 46 · ضرس تحت، يمينك · معالجة لبّية لرحى»), which are longer than the drawing's place: what is shown is what arrives.
- **«ما يراه المريض» of a signed visit has the plans too,** and nothing when none was offered. So the plans, an audited reading, are read when a signed visit with teeth is opened.

Reception:
- **Reception's plan is the tab «الخطط» of the patient's file** (`?tab=plans`, `&plan=<id>` for one of several), where who may read the clinical plan has the dentist's view: one address for both. The file's own head and tabs stand where the drawing has a short head.
- **Only what is new is sent as an answer,** and the answer's `desk` takes the plan's place on screen.
- **«احجز من الخطة» comes first when something waits for an appointment,** then «سجّل رد المريض»; while an answer is awaited, the answer comes first. An expired offer has none of the three acts and asks for a new one. «اتفاق تقسيط» of the drawing is B-02-08's.
- **What a missed appointment was for is said once for each day missed.** It goes away when it is booked again.

Booking:
- **The first question is what is done in the appointment; the usual booking follows,** with patient, doctor, branch and length, where the drawing had a day and an hour of its own: free times, queues, rooms and refusals have one screen.
- Under 5 minutes the length is the type's; above 480 the treatments are divided. After a refusal over the plan nothing can be saved: «عُد إلى الخطة».
- **It is for who has a role in the plan's branch,** as the server asks, with `appointments.manage` and `dental.plans.accept`; it stands in the dentist's view too. A plan of another branch is only read. One of an archived branch is booked where the member works.
- **What the patient did not come to is chosen first,** else the first of the plan.
- **Nobody is put in the place of the plan's dentist:** where they have no hours the booking says so and waits for a choice.
- **A moved appointment keeps its own length,** and free times are asked by it.

«ردود جديدة من التطبيق»:
- Its page is `/plan-answers`, opened from the home page alone, for `dental.plans.accept`; a support session looks, without names, phones or buttons. In «كل الفروع» the list is of every branch. It asks again each minute, marked as nobody's activity.
- **The treatment taken back is named when the answer has one alone,** for the list does not say which of several the appointment is of.
- **«من» is said only when the answer is of the whole plan.** Else «قبلت «تاج زيركون، 46»»: «1 من 4» read as three without a yes, of a patient who had answered them before.
- **One that takes back opens the appointment and the plan,** and says to look at what else is booked in it before cancelling: the appointment does not name its treatments.
- **The home page has it as the first row of «ينتظرك»,** not the drawing's tile: since A-13 what waits is a list there.

Words: the new texts speak of the patient as a man or a woman (`usePlanWords(patient)`). Those of B-02-03 are in the [backlog](../backlog/from-B-02-05.md).

Server (no change of the contract's shape):
- **The ways for one place are one treatment in the list too** (`saidOf()`). Accepting one refuses the others by itself, and reception read «قبل 1 من 2، ورفض 1» of a patient who refused nothing. The one that is still booked is always named.
- **`AppointmentCard.type.durationMinutes` is the appointment's own length when it has one** (`cardsOf()`), and that of its type otherwise. Before, a page could only guess it from the end minus the start, which is wrong when the type was changed since, and for a number in a queue.

Left open, found by the reviewer: after `pack.dental` ends, reception opens an old plan only from an address that names it, for nothing tells the page that the patient has plans ([backlog](../backlog/from-B-02-05.md)).

## Locked test changes
All of this slice's own, before they ever passed; no case was dropped.
- `b02-send.test.tsx`: the preview's lines are the app's own («السن 46 · سن تجريبي · …», «الأسنان 35، 36، 37»).
- `b02-desk.test.tsx`: «أكّد شفهيًا» is pressed as the button it is.
- `b02-plan-answers.test.tsx`: «معالجة لبّية لرحى، 46», with the drawing's comma.
- `apps/api/test/dental-plans/desk.test.ts`: a default value the linter calls useless.
- After the review, with the texts they check: the synthetic patient is a woman and is spoken of as one (a man has a case of his own); «2 من 5» of an answer that is not of the whole plan; a moved appointment's own length comes from its card. The home page's cases moved to `b02-home-answers.test.tsx`, for `a13-home.test.tsx` is at its length limit.

## Evidence
- Screens on a fake server that keeps the contract's rules: `packages/web-shell` `test/b02-send`, `b02-desk`, `b02-plan-answers`, `b02-home-answers`, `a04-*`. The server: `apps/api/test/dental-plans/desk.test.ts`, `plan-booking.test.ts`.
- The journey on the real server and database, with the patient's phone: `e2e/tests/clinic-web-b02-desk.spec.ts`, nine steps with axe in light, dark and on a phone.
- Compared with `design/screens/dental-plans/*.webp`. Differences are under Decisions.
- `critic`, one round on the journey's screens: ten points, all taken; the older texts of the first one on gender are in the backlog.
- `reviewer` on `2cff95d9`: one high, four medium, three low. Seven are fixed, each with a test but the drawer's branch: the wrong treatment named as taken back after a change for another way; times of the wrong length for a moved appointment; acts the server refuses on a plan of another branch; another dentist chosen without a word; «موعده اليوم» of a day gone by; the branch of a moved appointment; the background mark had no test. The eighth is the tab after the pack ends, above.
- The journey was run again after the fixes: nine of nine.
- Not seen here: a real tablet, a real phone, and a list of many answers with real names.

## Stopped at
Merged with this line.
