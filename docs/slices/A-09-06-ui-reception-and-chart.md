# A-09-06 UI code 2: reception's messages, the bell, the chart, and the full journeys

Status: Planned · Tier: T0 (patient data) · Branch: `feat/A-09-06-ui-reception-and-chart` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
Before the pilot: the owner's run on two real numbers (OD-45).
