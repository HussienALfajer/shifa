# A-09-06 UI code 2: reception's messages, the bell, the chart, and the full journeys

Status: Done (#352, 2026-12-25) · Tier: T0 (patient data) · Branch: `feat/A-09-06-ui-reception-and-chart` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 7–9, 12, 15–17, 20–23, 28, 36–44, 47, 52–56 on screen, "Offline" · Decisions: ADR-0046, ADR-0047, OD-158, OD-266, OD-268
Needs: A-09-04, and part 1 of A-09-05.

## Goal
Reception tells patients of a delay, clears what did not go by itself, answers cancel requests and verifies a phone at the desk, and always sees what truly left.

## Plan
**Part 1: the list.** «رسائل بانتظار الإرسال» with the return question, one after another, undo, take-over, offline reading; «متابعات لم تُحجز»; the menu item and its count.
**Part 2: the day.** The delay dialog (A-05's kept whole, with the audience), the card after it, clearing; replies on the board and in the appointment, booking the freed time; the bell.
**Part 3: the chart and papers.** «الرسائل» in the chart and appointment, the patient's QR, the QR on ticket and receipt, «توثيق رقم المريض», «لا تذكّر» in the plan, the follow-up interval saved in the visit.

Tests written first: opening WhatsApp marks nothing done; the question on return, also after a reload; the `wa.me` link not in telemetry; a delay result that counts sent, by hand and to call apart; offline «تم» waits; each state against the drawing; journeys: opt-in → reminder → «تأكيد»; delay → tasks; warning → resume.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-269).

## From A-09-01
Boards `A09Tasks`, `A09FollowUps`, `A09Delay`, `A09Replies`, `A09Messages`, `A09Papers`, `A09Plan`, `A09Bell`, `A09VerifyPhone`.

## From A-09-05
- **The poster and the card for reception:** `/settings/whatsapp/poster` opens to `messages.view`, but nothing on reception's screens leads there yet: link it from «رسائل بانتظار الإرسال» (or the menu entry of the messages).
- Ready to use: `packages/web-shell/src/messaging/` (`proof.tsx`, `opt-in-card.tsx`, `text.ts`), the five components of `@shifa/ui`, and `e2e/support/phone.ts` for a patient who writes, on the twenty-eighth clinic's fake gateway.

## What was built (2026-12-25)
- **The list** (`packages/web-shell/src/messaging/tasks/`, `/messages`): «رسائل بانتظار الإرسال» with the return question, «أرسلها بالتتالي», undo, take-over and offline reading; `/messages/follow-ups`; the menu entry with its count, and the way to the poster.
- **The day:** the delay dialog with who is told and how, its result with whom to call, and its end (`queue/delay-dialog.tsx`, `messaging/delay-*`); «ردود تحتاجك» over the queue and the reply in its appointment (`messaging/replies/`); the bell and «الإشعارات» (`messaging/notices/`).
- **The chart and papers:** «الرسائل» in the chart and the appointment (`messaging/history/`), the patient's QR, the invitation on the ticket and the receipt (offline too), «توثيق رقم المريض» (`/patients/verify-phone`), «لا تذكّر» in the plan, the follow-up interval saved in the visit.
- **Contract:** `UnbookedFollowUp` gained `fileNumber`, `phone` and `doctorId`, which the drawing shows and the answer lacked (screen contract updated).

## Decisions
- A patient's messages are read once when the chart or appointment is opened and never by a signal or a poll: each read is audited.
- «أعد الإرسال» stands only in the appointment, and only where it can succeed.
- A follow-up picked in the visit is saved at once; the proposed one only with «احفظها للاستقبال». Only who may book sees it.
- The reason of a delay starts at «تأخّر في البدء»; accepting a cancel request cancels at once with «طلب المريض», and the freed place is offered only for a time still ahead.
- «بدأ الطبيب الآن» is offered while no delay is recorded; afterwards its end is «بدأ الطبيب: إلغاء التأخير».
- Hours of appointments and messages are the clinic's (Damascus), whatever the device's clock is set to.
- «تم» without opening the message is recorded as a call: the member told the patient another way.
- On a phone «افتح واتساب» has a line of its own, as `A09TasksPhone` (left open by A-09-05).

## Evidence
- Page tests: `packages/web-shell/test/a09-{tasks,follow-ups,notices,delay,replies,history,verify-phone,papers,plan-visit}.test.tsx` and `a09-reception-contract.test.ts`; components: Ticket, Receipt and QueueCard gate tests and stories.
- Journeys: `e2e/tests/clinic-web-a09-reception.spec.ts`, seven, against the built API, a real database and the fake gateway: nothing waiting; opt-in, reminder, «تأكيد»; «إلغاء» to the bell and accepted; delay to four tasks; WhatsApp opened, the question after a reload, «تم» offline, no phone or text in an address of ours; warning, stop and resume; proving a phone and the follow-ups. axe clean in light and dark at 390, 768 and 1280 px. The reminder's day and the warning's 24 hours are moved in the throwaway database (`e2e/support/clock.ts`).
- Each screen compared with its approved drawing.

## Review
Reviewer, security reviewer and critic, one round each.
- **Reviewer (2 blocking, 6 others, all fixed):** a delay recorded offline is offered for telling once it is sent, with its own minutes; ending a delay asks whether to tell when only an earlier one was told of; the delay dialog starts from the delay that stands; a kept follow-up comes before a bundle's proposal, and of an earlier visit keeps the date shown; «تم» on a row nobody opened says a call; an answer lost on the way is not said to be «nobody was told»; the calendar's list wears the reply's mark; «أرسلها بالتتالي» stays with the message that was opened.
- **Security reviewer (3 low, all fixed):** a screen untouched for five minutes asks the server nothing, so it keeps no session alive; a command never reads an open chart's messages again unless it sent or answered one, and never an opened text; the notices and the opt-in code are kept only while the session is still this clinic's.
- **Critic:** full names in who is told, half hours in what is left, the poster's link, phone layouts, one sentence for «never wrote». Not taken: what needs new API fields (`docs/backlog.md`).

## Notes for the next session
Before the pilot: the owner's run on two real numbers (OD-45).
