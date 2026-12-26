# A-09-01 Design slice: every messaging and verification screen and the screen-to-API contract

Status: Done (#328, 2026-12-24) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-09-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), section "Screens" (all of it), criteria 1–32 as seen on screen · Requirements: MSG-01 to MSG-05, MSG-07 to MSG-22, MSG-24, MSG-32, PLT-16, PLT-17, SCH-25 · Decisions: ADR-0036, ADR-0040, ADR-0046, ADR-0047, ADR-0053, ADR-0056, ADR-0060, OD-264 to OD-269

First slice of A-09: nothing of A-09 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-09 screen in Play, keeps or drops each gap answer and improvement knowing its cost, and a written [screen-to-API contract](../specs/messaging/A-09-screen-contract.md) follows, which A-09-02 to A-09-04 build and A-09-05 and A-09-06 draw from.

## Stopped at
Done. The owner approved every screen on 2026-12-24 with gap answers ف1–ف15 and improvements 1–11, all kept: criteria 33–58 of the spec. The contract is final; A-09-02 to A-09-06 have slice files. Next: A-09-02.

## What is drawn
Page "Proposals" below A-10. "Shifa Screens · Clinic web": the 16 boards named in the contract, tablet and phone beside them. "Shifa Screens · Admin web": `A09ClinicMessaging`, `A09Platform` and their phones. Approved boards are copied, not changed. New components on `A09SheetComponents` with every state: MessageState, MessageBubble, MessageTaskRow, NoticeItem with NoticeBell.

| # | Gap | Answer drawn | Criterion |
|---|---|---|---|
| ف1 | Linking from the clinic's own phone | The page is opened on another device | 33 |
| ف2 | A QR nobody scans | Stops after 5 minutes, one tap renews | 34 |
| ف3 | Messages waiting when an event is switched off | Dropped, no task | 35 |
| ف4 | Two members on one row | Who opened it and when; take over | 36 |
| ف5 | What «تجاهل» does | Not sent; undo; can be messaged later | 37 |
| ف6 | «ربما أُرسلت» | Never sent again by itself | 38 |
| ف7 | When a follow-up leaves the list | Booked, or 14 days after its date | 39 |
| ف8 | A cancel request declined | No message; call | 40 |
| ف9 | An unclear reply's text | Not kept, not shown | 41 |
| ف10 | Who gets the QR on paper | Phones that never wrote | 42 |
| ف11 | How long notices stay | 30 days | 43 |
| ف12 | A phone on several charts | One verification serves all | 44 |
| ف13 | Owner's number or none at «نسيت كلمة المرور» | One page for both | 45 |
| ف14 | Stop-all and verification | Verification goes on | 46 |
| ف15 | A delay cleared after telling | Only those reached are told | 47 |

| # | Improvement (all kept) | Source | Lines | Slices |
|---|---|---|---|---|
| 1 | «جرّب على رقمي» | Claude's own | ~150 | 02, 05 |
| 2 | How many turned reminders on | [RN-10] opt-in is the gate | ~40 | 02, 05 |
| 3 | A5 poster | Claude's own | ~30 | 05 |
| 4 | «ماذا يصل المريض» timeline | Claude's own | ~60 | 05 |
| 5 | «أرسلها بالتتالي» | Speed at reception [RN-11] | ~80 | 06 |
| 6 | Reminded, did not answer | Reminders cut no-shows [RN-06 §4, §5]; vendors advise calling the silent | ~120 | 04, 06 |
| 7 | The delay text before sending | Claude's own | ~30 | 03, 06 |
| 8 | Book the freed time | Same vendor pages | ~50 | 04, 06 |
| 9 | Mark all read, grouped | [Notification guidance](https://design.visa.com) | ~50 | 04, 06 |
| 10 | QR beside the WhatsApp button on a computer | WhatsApp is on the phone | ~30 | 05 |
| 11 | Clinics that need attention | Claude's own | ~60 | 02, 05 |

Web research rests on search summaries, not on pages read in full.

## Re-estimate
Few and large, as the owner asked for A-08 (OD-264, OD-269); above ADR-0032's budget, built and reviewed part by part.

| Slice | What it does | Tier | Lines |
|---|---|---|---|
| A-09-02 | API 1: the WhatsApp gateway, linking, opt-in and out, health and stops; phone verification with its uses | T0 | ~9,500 |
| A-09-03 | API 2: the message engine: events, texts, timing, pacing, ladder, push; delay, installments | T0 | ~8,500 |
| A-09-04 | API 3: reception: tasks, replies, follow-up list, message state, notices | T0 | ~7,000 |
| A-09-05 | UI code 1: components; the owner's screens, sign-in, account, chooser, admin | T0 | ~9,000 |
| A-09-06 | UI code 2: reception, bell, delay, replies, chart, verification at the desk; full journeys | T0 | ~9,500 |

02, 03, 04 in order (each changes the schema the next reads). 05 can start after 03 and run beside 04. 06 needs 04, and 05's components.

## Evidence
- Owner's approval 2026-12-24 (decision card «اعتمدها كلها»): all drawings, gap answers and improvements
- Critic: one round, 29 findings, all checked and answered on the drawings: a result that said everyone was told before anything left; A-05's delay reasons and lengths missing; a wrong main button on an unclear reply; false promises of a verified phone; undo after «تجاهل»; the clinic's phone in every text; swapped chart labels; one cast of patients and times across boards. The poster's page keeps empty space at the bottom on purpose
- Reviewer on the contract: 15 findings, all taken: installments hidden without `billing.view`, support without phones or texts, read audits, a realtime channel for a member without a branch, the follow-up interval's own rows, existing error names, what waits moved to A-09-03
- `verify docs`: all green
- Every board state (369) rendered locally without page errors, unfilled holes or overflow; no literal colours. The canvas viewer itself could not be checked from the session

## Notes for the next session
The drawings live in the owner's account. Admin's daily bars stand in for the system's UsageChart, which that canvas's older bundle lacks: build with UsageChart.
