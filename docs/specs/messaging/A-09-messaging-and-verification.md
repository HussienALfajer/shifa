# Spec A-09: messages, clinic WhatsApp and phone verification

Status: Approved by the owner 2026-12-24, amended the same day with criteria 33–58 from the drawings ([contract](A-09-screen-contract.md)) · Date: 2026-12-24 · Risk tier: T0 (authentication, tenancy/RLS, patient data, a signed webhook, migrations, permissions) · Owner: product owner
Builds on [A-01a](../platform/A-01a-clinic-owner-sign-in.md), [A-02](../platform/A-02-settings-entitlements-console.md), [A-03](../patients/A-03-patients.md), [A-04](../scheduling/A-04-appointments.md), [A-05](../scheduling/A-05-queue-and-reception-day.md) and [A-06](../billing/A-06-billing-three-currencies.md). Domain: [messaging-and-verification](../../domain/messaging-and-verification.md). Decisions: ADR-0016, ADR-0017, ADR-0036, ADR-0038, ADR-0047, ADR-0053, ADR-0060; OD-12, OD-23, OD-45, OD-46, OD-76, OD-88, OD-91, OD-158.

## Goal
A patient hears from the clinic without reception typing: a booking is confirmed, moved or cancelled, tomorrow's visit is remembered, a late doctor is announced. Messages leave from the clinic's own WhatsApp number, slowly and only to people who wrote to it first. Whatever cannot go by itself becomes one short list that reception clears with a tap, so nothing is lost when WhatsApp stops. The same work gives Shifa its way of proving that a person owns a phone number, without SMS, which the patient app and public booking (A-11) stand on.

Requirements: MSG-01 to MSG-05, MSG-07 to MSG-22, MSG-24, MSG-32; the server side of MSG-25, MSG-26, MSG-29, MSG-33 to MSG-35; PLT-16 (messages sent and failed), PLT-17, SCH-25 (sending).

**What A-09 delivers and what waits for A-11.** There is no patient app yet. A-09 builds the message engine, the clinic's WhatsApp, the reception list, the inbox records, the push sender and the verification service, proven against a fake gateway, a fake FCM and a simulated device. A-11 builds the patient's screens on top: sign-in, inbox, permission and battery guide, and the reception claim's QR on the phone. So A-11 depends on A-09 (PAT-09, PAT-21, PAT-22, PAT-29, PAT-32).

## User stories
- Owner → «واتساب العيادة» → reads and accepts the risk → scans the QR with the clinic's phone → «مرتبط» → prints the poster «راسلنا لتصلك تذكيرات مواعيدك».
- Reem → scans the poster, presses send → from now on her messages arrive by WhatsApp → the evening before: «تذكير: موعد ريم غداً الخميس 10:15 مع د. سامر…» → answers «تأكيد» → reception sees «مؤكد · واتساب».
- Receptionist → Dr. Samer is 40 minutes late → «تأخير» → «أبلغ 12 مريضاً» → nine go by themselves, three appear in «رسائل بانتظار الإرسال» → a tap opens WhatsApp with the text ready.
- Doctor who forgot the password → «نسيت كلمة المرور» → sends the code from their own phone → sets a new one, without calling the owner.
- Owner → «توقّف الإرسال 24 ساعة: تحذير من واتساب» → reads what to do → next day confirms and sending resumes.

## Acceptance criteria
Events and texts (MSG-03, MSG-19)
1. Patient messages in Release 1: booking confirmed, moved, cancelled by the clinic; reminder; delay notice; follow-up due; installment due (criterion 8). «Turn is near» and «called» are push only and start with A-11. No marketing and no free-text bulk sending exists.
2. The reminder goes 24 hours before (default on) and optionally 2 hours before (default off). One due in quiet hours goes earlier, the evening before, never after the appointment. An appointment booked less than 24 hours ahead gets the confirmation only.
3. Each event is sent from the state at sending time, not at queueing time: a cancelled, moved or finished appointment drops its waiting messages. The same event never reaches the same patient twice (an idempotency key per appointment, event and appointment time).
4. A message holds the patient's given name, day, date, time or number with expected time, doctor, clinic and branch, and the branch phone. It never holds the appointment type, diagnosis, service, amount, file number or a document.
5. Shifa ships 3 to 5 wordings per message in Arabic. The owner edits them in «نصوص الرسائل» with fixed placeholders, at most 500 characters, with a live sample; a text missing its required placeholders, or holding a link, is refused. Original wordings can be restored.
6. The owner switches each event on or off for the clinic. Moved and cancelled cannot be switched off: with sending off they become a task (criterion 20).
7. **Delay** (SCH-25): after «تأخير» reception sees who would be told, booked or confirmed and not yet arrived, and sends with one confirmation. A second delay for the same shift replaces what is still waiting. Delay messages go before other waiting messages. When the queue cannot reach everyone before their time, the screen says how many and lists them for a call.
8. **Installments** (OD-268): an unpaid installment sends one reminder by itself the day before its date, outside quiet hours. The message names the due date and not the amount. Several due the same day for one patient make one message. Paid, moved or voided before sending: nothing goes. «لا تذكّر» on a plan stops its reminders when the clinic agreed otherwise (the permission that edits the plan; audited). Overdue installments send nothing.
9. **Follow-up**: a follow-up the doctor set and nobody booked is listed in «متابعات لم تُحجز» from 3 days before its date; staff send or book. A booked follow-up is an ordinary appointment.

Channels (MSG-01, MSG-02)
10. Order for each event: inbox record when the phone has a verified patient account (A-11), push, the clinic's WhatsApp if opted in, then a manual task. Every step is a delivery attempt with state: waiting, sent, delivered, read, failed, dropped with its reason.
11. In the push adapter: ADR-0038's rules (inbox first, collapse key per appointment, TTL, receipts, the 2-minute and 1-hour fallbacks, dead tokens). Without Firebase credentials the adapter is off and the ladder goes on. A push is asked about again right before it leaves, as a WhatsApp message is; a receipt that comes after the message became a task closes the task, unless a member already dealt with it (built as recommended, waiting for the owner).
12. The patient's chart and the appointment show «الرسائل»: event, channel, time and ticks. Texts are rebuilt from the template version and fields, not stored as sent.

The clinic's WhatsApp (MSG-07 to MSG-18; ADR-0036)
13. One number per clinic, all branches together, linked by the owner only. Before the QR the owner reads and accepts the risk text, versioned and stored with who and when: the number may be banned, use a dedicated number and phone, keep it online, never use it for groups or personal chats.
14. The page shows: not linked, waiting for the scan, linked (masked number, last seen, sent today, room left this hour), unlinked by the phone, stopped by a warning, gateway down. The QR is shown to the owner alone, renews itself and is never stored or logged. Unlinking asks first and moves waiting messages to tasks.
15. **Opt-in** (MSG-13): only a phone that wrote to the clinic's number receives automatic messages. The ways in: a `wa.me` link and QR on the ticket, receipt, a poster and a card reception shows. The chart shows «واتساب: مفعّل / لم يراسل العيادة / أوقف الرسائل». Staff cannot switch it on by hand.
16. **Opt-out** (MSG-14): `إيقاف`, `ايقاف` or `STOP` stops at once, drops what waits and sends one confirmation. The word counts alone, with any punctuation, quotes or emoji around it (`stop.`, `«إيقاف»`, `إيقاف؟`), and not inside a sentence. `اشتراك` is a consent, so it counts only with quotes, full stops or exclamation marks around it: `اشتراك؟` and `❌ اشتراك` turn nothing on (recommended, waiting for the owner, OD-314). After an opt-out only `اشتراك`, or a new message through the opt-in link, turns it on again (ADR-0060). These words and those of criterion 17 are heard up to 12 hours late when Shifa was away, each once and by the time it was written; a stop heard more than 10 minutes after it was written gets no confirmation, which could arrive at night; any other event older than 10 minutes is refused (built as recommended, waiting for the owner).
17. **Replies** (OD-266): «تأكيد» to a reminder confirms the appointment (channel `whatsapp`). «إلغاء» creates a request that reception accepts or declines; nothing is cancelled by itself, and «تأكيد» pressed in the patient app after it answers the request (outcome `confirmed`). An «إلغاء» heard late, written before the appointment was confirmed or before a request to cancel it was answered, opens no request: it is an unclear reply, so a person asks (built as recommended, waiting for the owner). The match is by the quoted message, or when exactly one reminder to that phone is unanswered; otherwise the reply becomes a note for reception, «رد غير محدد». Late replies, after the time or after a move, change nothing and are listed.
18. Any other inbound text is not stored or shown: only the time of the last message is kept. The clinic answers people on its own phone. Group, newsletter and own-phone events are dropped before processing.
19. Pacing, quiet hours, typing, the hourly cap, at-most-once sending, the breaker, resume by the clinic, health states, `@lid` resolution, signed webhooks and matching of ticks follow ADR-0036. The cap and gaps are platform settings, not the clinic's (OD-12).

«رسائل بانتظار الإرسال» (MSG-16)
20. One list per branch of what did not go by itself, soonest appointment first: no opt-in, opted out, failed, «ربما أُرسلت», WhatsApp stopped. A confirmation of a booking makes no task (the patient was told at booking); reminder, moved, cancelled, delay, a delay cleared, a follow-up reminder and installment do; an installment's task is seen only by members who may view billing.
21. Each row offers «افتح واتساب» (OD-158's rules: built on the client, no telemetry), «اتصال», «تم» and «تجاهل». Opening does not mark it done; on return the screen asks «هل أُرسلت؟». A task closes by itself when its appointment or due date passes or its reason goes. Two members on one row: the second sees who took it.
22. An opted-out patient's row offers a call only.

Staff notices (MSG-04)
23. A bell «الإشعارات» shows cancel requests, unclear replies, WhatsApp stopped, unlinked or unseen for 10 days, and tasks nearing their time. Each goes to members whose permission covers it, links to its place and is read per member. A-11 adds online bookings through the same list.

Phone verification (MSG-20 to MSG-22, MSG-24; ADR-0036)
24. The service gives a device a code valid 10 minutes, bound to the device, a purpose and the claimed number; the person sends it to the platform's number after the fixed phrase; a match confirms within 2 seconds of the webhook. Purposes: `patient_sign_in` (A-11), `staff_phone`, `staff_password`.
25. The platform number never starts a chat; its one reply names the action and says whom to contact if it was not asked for. A wrong sender, reused, expired or other-device code fails, and says which only to the asking device.
26. Limits count per device, sender and address, never in a way that lets a stranger lock someone's number (backlog, 0.3-S5b). Every start, success and failure is audited without the number.
27. **Hidden number**: WhatsApp now lets people use a username and hide their number. A sender whose number cannot be found never verifies; the screen says «لم يصلنا رقمك من واتساب» and offers reception (28) or, for staff, the owner's link. The same patient at a clinic's number is not opted in, and the health page counts such messages.
28. **At reception** (MSG-21): staff with the permission scan or type the claim code from the patient's phone, see the charts on that number in this clinic, check the person and confirm. It verifies the phone only and links no chart by itself. For a patient's sign-in it reaches the charts of this clinic alone (44), and an account that is there already opens a day later, its phones told (A-11b criterion 1, ADR-0069). Audited with the member.
29. **Staff password** (OD-267): on «نسيت كلمة المرور» a member who is not an owner proves their phone, then sets a password by A-01a's criterion 8; all sessions end. TOTP, when enrolled, is still asked at sign-in. Owners and super admins are sent to a recovery code or the platform. The answer never tells whether a number has an account.
30. A member verifies their own phone from «حسابي». A verified phone may accept or decline an invitation from the clinic chooser (closes OD-91's wait); an unverified one keeps using the link. OD-88's risk ends for verified phones and stays for the rest.

Platform (PLT-16, PLT-17)
31. Admin web shows each clinic's session state, last seen, warnings, sent and failed per day, and the platform number's health, with no patient number or text. The super admin can stop a clinic's sending or all sending at once, with a reason; the platform number is linked here.
32. An entitlement `messaging.whatsapp` (on in all plans) hides and stops WhatsApp when off; the manual list keeps working.

From the approved drawings ([A-09-01](../../slices/A-09-01-design-and-screen-contract.md)); 33–47 answer its gaps, 48–58 are its improvements
33. The linking QR is opened on a device other than the clinic's phone, and the page says so on a phone.
34. The QR stops renewing after 5 minutes unscanned; one tap starts again.
35. Switching an event off drops its waiting messages and makes no task of them (amends 6).
36. A task row shows who opened it and when; another member may take it over, and the first sees that.
37. «تجاهل» means the message is not sent. It can be undone, a moved or cancelled one asks first, and the appointment can still be messaged later.
38. A message «ربما أُرسلت» is never sent again by itself.
39. An unbooked follow-up leaves the list when booked or 14 days after its date (amends 9). The interval the doctor picks in the visit is saved even when nothing is booked.
40. When reception keeps an appointment whose patient asked to cancel, no message goes: the screen says to call.
41. An unclear reply's text is neither kept nor shown (18); the screen says to read it on the clinic's phone and offers a call first.
42. The opt-in QR prints on tickets and receipts only for phones that never wrote to the clinic.
43. Notices are kept 30 days.
44. Verifying a phone serves every chart on it in that clinic. Verified by a reception, it serves that clinic only: the sign-in it opens finds, links and shows nothing of another clinic until the phone itself sends a code, and an account's deletion on the web by it waits a day (ADR-0069).
45. An owner's number and a number without an account end on the same page (29).
46. Stopping all sending leaves phone verification working. Allowing it again asks for a reason, and clinics that WhatsApp warned stay paused until their owner resumes.
47. Clearing a delay after telling patients tells only those whom the first message reached, with their original time.
48. The owner tries a real message on their own phone after writing to the clinic's number like a patient; it is not counted.
49. The owner sees how many patients turned reminders on and how many last week.
50. The poster prints at A4 and A5.
51. The events page shows on a timeline what a patient receives and when.
52. Waiting messages can be sent one after another, each still confirmed by itself.
53. A separate list shows who was reminded and did not answer, for a call; it is not counted as waiting.
54. The delay dialog shows who gets the message by itself, who by hand and who must be called, the text itself, and never says "told" before it left. Those to call stay in the list until handled.
55. After a cancellation is accepted, the freed time can be booked for another patient at once.
56. Notices of one kind are grouped, and all can be marked read.
57. On a computer the code is offered first as a QR for the person's phone.
58. The platform page lists the clinics that need attention: paused, unlinked, unseen.

## Edge cases
- Several family members on one phone: one opt-in serves the number, each message names its person; an opt-out covers all of them.
- The phone is changed or the chart merged: waiting messages follow the chart's new number, whose opt-in is looked up afresh.
- The same phone in two clinics: opt-ins, messages and opt-outs are separate.
- The clinic links another number: opt-ins stay with the old one, and patients must write to the new one; the page says how many before linking.
- A restored backup or a long outage: messages past their time are dropped, never sent late in a burst.
- A clinic suspended or a member removed: sending stops; tasks stay with the branch.
- The branch's time zone sets days, quiet hours and the text's time.

## Offline
Sending needs the server. Changes made offline create their messages at sync, if still true. A delay recorded offline is offered for sending on reconnect. The manual list shown before the outage stays readable; «تم» waits for the connection. Linking, texts and verification say «يحتاج اتصالًا».

## Permissions
| Key | Grants | Default roles |
|---|---|---|
| `messages.view` (new) | message state on appointments and charts the member may see | owner, receptionist, assistant, doctor (own patients) |
| `messages.send` (new) | delay notices, the manual list, follow-up reminders, cancel requests | owner, receptionist |
| `messages.setup.manage` (new, sensitive) | events and texts | owner |
| owner only | link, unlink, accept the risk, resume after a warning | owner |
| `patients.phone.verify` (new, sensitive) | confirm a patient's phone at reception | owner, receptionist |
Follow-ups show patient, doctor and date only, never clinical text. Support sessions see states read-only, never a QR.

## Money, abuse and privacy
- No money moves; amounts are never in a message.
- Every new clinic table is tenant-scoped with FORCE RLS and an isolation case; verification rows are global, behind the auth role, and purged 24 hours after expiry.
- Never in logs, spans, errors, audit or signals: numbers, names, texts, codes, QR values, tokens. WAHA's logs pass the Collector's redaction.
- WhatsApp shows a message on a locked shared phone, hence criterion 4. Documents never go by WhatsApp (OD-265).
- WAHA sits on a private network; webhooks are checked (container, HMAC, freshness, Host) before anything is read. Outside production only allowlisted numbers receive (MSG-32).
- Delivery attempts are kept 12 months, then only daily counts remain.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–6 | Unit tests of scheduling at each hour, zone and quiet-hour edge, and of the text builder with every placeholder; API tests: state at sending time, one message per event, refused texts, switches |
| 7–9 | API tests: who is told, replacement, priority, those who cannot be reached; an installment reminded once, the day before, and not when paid, moved, voided or marked «لا تذكّر»; no amount in the text; the follow-up list |
| 10–12 | Ladder tests over a fake gateway and fake FCM: every failure ends in the next channel or a task; killing the gateway loses nothing |
| 13–19 | ADR-0036's suites ported from the spike to product code with its fixtures: opt-in and out, pacing with a fake clock, 463/475, resume, replayed and forged webhooks, foreign session, `@lid`; reply matching table (quoted, one, several, late, unknown) |
| 20–23 | API tests per reason and automatic closing; two members on one row; browser test of the return question; notices per permission |
| 24–28 | Verification suites on the fake (phrase, digits, expiry, device, sender, reuse, limits that cannot lock a victim, hidden number, platform never initiates); reception claim with permission and audit |
| 29–30 | API tests on the real sign-in flow: non-owner reset, owner refused, same answer for unknown numbers, sessions ended, TOTP still asked, chooser acceptance only when verified |
| 31–32 | API tests: no patient data in admin answers, both stops, entitlement off |
| 33–58 | The contract's rows, each by a contract test in its API slice; 33, 51, 52, 57 by browser tests; 50 by print goldens |
| Privacy | Leak test with synthetic numbers, names, texts and codes; isolation cases; route permission matrix |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend and fake WAHA (link → opt-in → reminder → «تأكيد»; delay → tasks; warning → resume; forgotten password) |
| Real WhatsApp | One owner's run on two dedicated numbers (OD-45) before the pilot |

**Before the pilot, not before coding:** written confirmation of the GOWS licence (ADR-0036); real phones in Aleppo and Azaz for push (OD-52); the 4 to 6 week pilot of the limits (OD-12); a check on real WhatsApp of a sender with a username and hidden number (27).

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark; desktop and 10-inch tablet, phone where named.
- **«واتساب العيادة»** (owner; phone too): the states of criterion 14, risk text, QR, resume after a warning, poster and card.
- **«الرسائل والتذكيرات»** (owner): events with switches and timing; **text editor** with sample, refused text, restore.
- **«رسائل بانتظار الإرسال»** (reception; phone too): list by reason, empty, taken by another, return question, stopped banner, offline, no permission, error.
- **«متابعات لم تُحجز»**: list with choice and send, empty, reminded recently. **«لا تذكّر»** in A-06's installment plan.
- **Delay dialog** of A-05 gains the recipients and the result. **Cancel request** and «رد غير محدد» in the queue and appointment.
- **«الرسائل» card** in the chart and appointment, with ticks and the opt-in state; the opt-in QR on the ticket and receipt.
- **Bell «الإشعارات»**: list, empty, unread.
- **«توثيق رقم المريض»** at reception: scan or type, match, no chart, expired, done.
- Sign-in: **«نسيت كلمة المرور»** (phone too): number, code and WhatsApp button, waiting, hidden number, expired, too many tries, new password, owner's path. **«حسابي»**: verify my phone. Clinic chooser: accept an invitation.
Admin web: **clinic messaging health** tab, **platform number** and stop-all.

## Out of scope
The patient app's and public pages' screens (A-11); «turn is near» and «called» (A-11, with A-10); sending documents (OD-265); a chat with patients inside Shifa; marketing; a number per branch; e-mail; SMS; Telegram; the official Cloud API (OD-12); Huawei Push Kit; English or Turkish texts (OD-16).

## Open questions
None.

## Sources
[RN-10 §1 to §7], [RN-06 §5]; spikes [S5](../../spikes/s5-whatsapp.md), [S7](../../spikes/s7-push.md). Read 2026-12-24: WAHA [repository](https://github.com/devlikeapro/waha) (Apache-2.0; nothing on the GOWS engine's own licence) and [contacts](https://waha.devlike.pro/docs/how-to/contacts/) (a LID lookup may answer no number). From search results only, not opened: WhatsApp usernames that hide the number, [reserved from June 2026 with a gradual rollout](https://thenextweb.com/news/whatsapp-usernames-reserve-phone-number-privacy); Syria still named as restricted for the official platform in provider pages ([360dialog](https://docs.360dialog.com/docs/support/client-faq)), not confirmed on Meta's own.
