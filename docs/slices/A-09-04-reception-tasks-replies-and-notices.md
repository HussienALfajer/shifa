# A-09-04 Reception's list, patients' replies, message state and notices (API)

Status: Planned · Tier: T0 (patient data, tenancy/RLS, migration, permissions) · Branch: `feat/A-09-04-reception-tasks-replies-and-notices` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 9, 12, 17, 18, 20–23, 36, 37, 39–41, 43, 53–56 · Requirements: MSG-04, MSG-16, SCH-25 · Decisions: ADR-0036, ADR-0060, OD-158, OD-266
Needs: A-09-03.

## Goal
Reception sees in one list what did not go by itself and closes each row with a tap; «تأكيد» confirms, «إلغاء» waits for a person; every member gets the notices they may act on.

## Plan
**Part 1: tasks.** The list with filters and count, taken and take-over, done by WhatsApp or call, dismiss and undo, closing by itself, the installment rows, reminded without an answer, call-only rows of a delay.
**Part 2: replies.** Matching (quoted, one, several, late, unknown), confirm by the patient, requests, keep, seen, `replyId` on cancel and confirm; marks on the queue, calendar and appointment.
**Part 3: state and notices.** The chart and appointment cards, the rebuilt text, sending again; follow-ups not booked and their reminder; notices per permission, grouped, read, 30 days.

New tenant tables with FORCE RLS, classification and isolation cases: tasks' takers, replies (kind and time, never text), notices and their reads.

Tests written first: each reason makes its task and closes by itself; two members on one row; take-over; undo after the time passed; the reply table; a late or unclear reply changes nothing; two members answering one request; billing rows hidden; follow-up window edges and no clinical text; a notice only to whoever may act; own patients of a doctor; leak test; permission matrix; an assistant without `billing.view` finds no installment in list, card, count or text; support gets no phone, name or text; reading audited; an event already sent is not sent again; any change of the appointment closes its reply; isolation cases.
Estimated hand-written lines: ~7,000 (above ADR-0032 by the owner's choice, OD-269).

## From A-09-01
Every row of the [contract](../specs/messaging/A-09-screen-contract.md) owned by A-09-04.

## Stopped at
Not started.

## Notes for the next session
The read of unbooked follow-ups takes a period and a doctor scope, because A-12's «المتابعات» (its criterion 25) uses the same one; the window of 3 and 14 days belongs to this route only.
