# A-09-04 Reception's list, patients' replies, message state and notices (API)

Status: Done (#347, 2026-12-24) · Tier: T0 (patient data, tenancy/RLS, migration, permissions) · Branch: `feat/A-09-04-reception-tasks-replies-and-notices` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 9, 12, 17, 18, 20–23, 36, 37, 39–41, 43, 53–56 · Requirements: MSG-04, MSG-16, SCH-25 · Decisions: ADR-0036, ADR-0060, OD-158, OD-266, OD-287, OD-288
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

## Decided while building
- **«ذُكّروا ولم يردّوا» is read live** (OD-287). A row is stored only once a member takes it, calls or puts it aside, so a confirmation needs no clean-up.
- **A taken row** is changed only by who took it. «أكملها أنا» (`takeOver`) does not check the version: whoever takes over saw who had it.
- **Late and old replies** leave the list by themselves (OD-288). «أبقِ الموعد» answers only a request to cancel, and «رأيتها» only an unclear or late reply; the other way round answers 404.
- **Matching a word to an appointment:** a quoted message decides; else the only reminder that waits for an answer; with several, all are marked unclear and nothing changes. The appointment is read again under its lock, so a word never confirms a time that was moved; one written before we asked of the time it has now is unclear. A «تأكيد» delivered after a newer «إلغاء» does not win over it.
- **A phone the chart no longer has** decides nothing, plain or quoting: its word is an unclear reply, for a person.
- **Changing one's mind again and again** opens the same reply and rings its notice again, so a phone adds no rows without end. A late word nobody looked at stops asking after three days, in the list and the bell.
- **What the patient wrote is kept nowhere:** a reply is its kind and time.
- **Any change of the appointment closes its reply** in the same transaction, in the lock order appointment, messages, replies.
- **Sending again** never repeats what left. A doubtful one («ربما أُرسلت») comes back only as a member's task.
- **Without `billing.view`** an installment's row, message and text do not exist, in the lists, the counts and by id; a doctor finds only those of patients they treat, as in billing (A-06-04b).
- **A doctor finds no message of a colleague's appointment** on the chart, nor its text (OD-155): an appointment counts as whoever's it is now, a follow-up as whoever set it.
- **Who had a message sent** is an audit row with ids only: `messaging.sent_again`, `messaging.follow_up_reminded`.
- **The bell** is worked out when read: a notice shows only to who may act on it now and may see the chart. A support session has no unread count.
- **Reading messages** writes `patient.chart_viewed` with `part: messages`; the recently opened charts leave these rows out.

## Migrations
- `20261224220228_a09_reception_tasks_replies_notices` (expand, generated): `message_reply`, `notice`, `notice_read`; the taker, who closed it and how on `message_task`.
- `20261224220230_a09_reception_tasks_policies` (expand, custom): row security, grants, and one function that returns ids of clinics with work due.
- Rollback: as in the second file's header.

## Evidence
- Slice tests: `reception-tasks`, `reception-replies`, `replies-trust`, `message-state`, `follow-ups-remind`, `installment-tasks`, `owner-notices`, `pages` (`apps/api/test/messaging/`), the isolation cases and the route matrix. As in A-09-03 the contracts and the plan's list came first and the tests after the code. The shared fixtures found three date fields the Dart client would have turned into times; they are fixed.
- Reviews: `reviewer` 1 blocking, 4 should-fix, 8 notes; `security-reviewer` 0 high, 3 medium, 3 low. All findings are fixed, each with its test. Accepted: a «إلغاء» delivered after a newer «تأكيد» still asks a person, because asking is safer than ignoring it.

## Stopped at
Built. No screen uses it yet (A-09-06). Nothing was sent to a real number.

## Notes for the next session
- **A-09-06:** every shape is in the [contract](../specs/messaging/A-09-screen-contract.md). `text` is null for a call and in a support session. The offline day keeps no `reply` nor `confirmedVia`: both are null until the live board is read.
- **A-11a-04, A-11b-04:** `PATIENT_ANSWERS_PORT` confirms an appointment as the patient; `settleReplies` must be called by any new writer of an appointment.
- **A-12's «المتابعات»** reads the same `unbookedFollowUps()`; the window of 3 and 14 days belongs to this route only.
