# Spec A-05: queue and reception day — daily queue, walk-ins, next patient, thermal ticket, waiting-room screen, offline reception

Status: Approved by the owner 2026-12-01; amended with criteria 31–47 from the design slice A-05-01 (owner 2026-12-01) · Date: 2026-12-01 · Risk tier: T0 (tenancy/RLS, permissions, migrations, patient data, a public route, device tokens, offline sync) · Owner: product owner
Builds on [A-03](../patients/A-03-patients.md) and [A-04](A-04-appointments.md) (order: OD-75). Decisions: ADR-0014, ADR-0015, ADR-0031, ADR-0034, ADR-0047, ADR-0053; OD-29, OD-37, OD-39, OD-163 to OD-173. One spec by the owner's choice (OD-163), above the usual size. Screens: inventory below; drawn in the design slice before the API (ADR-0047).

## Goal
The clinic day runs from one list per doctor: booked patients and walk-ins arrive, wait, are called into the room and finish, in an order the clinic can trust and reception can correct. Each waiting patient gets a printed ticket with a number and a QR code that shows their place without signing in; a TV in the waiting room shows who is called, with no names. When the internet drops, reception keeps today's queue working on the same device and syncs without loss when it returns. Voice calling is A-10, cash (online and offline) A-06, patient notices A-09.

Requirements: SCH-16 (walk-in numbers), SCH-17, SCH-18 (amended by OD-165), SCH-20 to SCH-24, SCH-25 (recorded and shown; sending in A-09), SCH-27, SCH-28, SCH-29, SCH-30 (offline print), SCH-31 (without cash and voice), SCH-32, SCH-33, SCH-34; VOX-14, VOX-19, VOX-20 and VOX-24 visual parts (OD-167); A-03 offline registration (A-03 out of scope); backlog A-03-02 L3.

## User stories
- Receptionist → «ريم أحمد» arrives for her 10:15 → «حضر» → she is «في الانتظار», third in Dr. Samer's list; the ticket prints «الرقم 14 · قبلك 2 · ~10:40».
- Receptionist → a walk-in «مراجع بدون موعد» → quick registration → he is placed after the next two booked patients and gets a ticket.
- Doctor → «التالي» on the tablet in room 2 → the current patient is «انتهى», number 15 flashes on the TV «الرقم 15 ← العيادة 2».
- Receptionist → a child with a deep cut → «طارئ» with reason «إصابة» → top of the list, audited.
- Receptionist → the internet drops → the banner «دون اتصال منذ 12 د · 7 تغييرات بانتظار المزامنة» → registers two walk-ins and prints tickets «مؤقت» → on reconnect the numbers are confirmed or changed and the changes are listed for reprint.
- Patient → scans the ticket's QR → sees «الآن: 12 · رقمك 14 · قبلك 2 · ~10:40 · الطبيب متأخر 15 د».

## Acceptance criteria
Daily queue (SCH-17, SCH-18; OD-165, OD-171)
1. Each doctor × branch × shift occurrence of today has one queue holding its appointments of every source (`phone`, `in_person`, `walk_in`; A-11 adds app and web). Recommended, waiting for the owner (OD-319): a leave inside the shift, saved before the first patient or while people wait, moved or not, and an earlier start or a longer shift leave it one queue once somebody is written in it: new arrivals, walk-ins and queue numbers go on with its numbers on the same card (numbers already booked for the changed hours stay as they were told). During such a leave no walk-in is added, and the card says when the doctor is back; a walk-in a device took offline meanwhile is kept. An extra shift that begins when a shift ends has a queue of its own, numbered from 1.
2. Statuses: booked «محجوز», confirmed «مؤكد», waiting «في الانتظار» (arrival recorded with its time), in room «في الغرفة», done «انتهى»; exits no-show «لم يحضر» and cancelled «ملغى». A-04's table of allowed moves gains: booked/confirmed → waiting, waiting → in room, in room → done, in room → waiting («أعِده للانتظار»), done → in room (the same day, «تراجع»), booked/confirmed → no-show, waiting → no-show (recommended, waiting for the owner, OD-312: a patient who left before the turn; it counts as a no-show like any other. After a call it is refused with 409 `visit_written` once the doctor wrote in the visit; a visit left empty stays as it is, so that a note still on the doctor’s offline device is saved when it arrives, a new call finds the same visit, and the doctor can clear it with «احذف الفارغة»), no-show → waiting (the same day; a patient who had arrived gets back the number, the arrival time and the place). Each move records who, when and the device; 409 `invalid_transition` otherwise.
3. Arrival «حضر» is allowed from the shift's day start to its end + 1 h; a booking of another day answers 409 `not_today`.
4. One hour after a shift occurrence ends, its remaining booked and confirmed appointments become no-show by themselves (actor: system); reception may undo it the same day (criterion 2) or mark it earlier by hand. Recommended, waiting for the owner (OD-313): a booking whose time a doctor's leave or a clinic closure covered is not made a no-show, it stays in «مواعيد تحتاج نقلاً» (A-04 criterion 16). A queue number counts by the time its patient was told to come at; a leave or closure removed later still counts for the days before its removal. Recommended, waiting for the owner (OD-312): a patient still waiting 36 hours after the end of the day (the oldest command a device may still send) becomes a no-show too, but only when the day’s own record says the doctor went on without them: the queue called somebody who arrived after them, or called them and left nobody of that queue waiting uncalled, and nobody it called is still «في الغرفة». The row stays open when a leave or closure covered it, when a visit of theirs holds anything, and when their doctor was still calling or finishing patients in the last hour of that day. In doubt it stays open: nobody is recorded as absent by a guess (a doctor who works on paper calls nobody, or only the first).

Order (SCH-20, SCH-21, SCH-23; OD-164, OD-172)
5. Slot shifts: waiting patients are ordered by appointment time; one who arrives more than 10 min after their time is placed by arrival. Walk-ins follow the doctor × branch rule: one walk-in after every N booked patients (N 1–10, default 2), or «حسب الوصول» for everyone.
6. Queue-number shifts: waiting patients are called by number; a walk-in takes the next number from the shift's counter (A-04 criterion 13), past the capacity if needed (marked «فوق السعة»); a patient whose number has passed while absent enters right after the next waiting patient.
7. Slot-shift arrivals receive a ticket number at arrival from the same occurrence counter, so every waiting patient has one number for the ticket and the screen.
8. «طارئ» puts a waiting patient at the top with a reason key (`pain`, `trauma`, `bleeding`, `other`); audited. Reception may also move a patient up or down, «تخطٍّ» (after the next waiting patient), call a specific patient, recall «إعادة نداء» the current one, and mark no-show; each is logged with who and when. A manual order is kept until the patient leaves waiting.

Next patient (SCH-22; OD-173)
9. «التالي» for a doctor, in one transaction: the doctor's patient in room becomes done, the first waiting patient becomes in room and a call event is created (number, room label, time). Two presses at once call one patient; the second answers the state.
10. Reception presses it from the doctor's card; the doctor from «دوري» on a phone or tablet (their own queue only). The room is the appointment's room, else the doctor's room for the day (set on the board), else none (the screen shows the doctor).

Waiting time and delay (SCH-24, SCH-25; OD-169)
11. Each waiting patient has an expected time: now + the expected lengths of those ahead, from the doctor's average room time over their last 20 done visits in 30 days (fallback: the type's duration), plus the doctor's current delay. Shown to staff, on the ticket and on the QR page; never stored as a promise.
12. «تأخير» records a delay for a doctor's occurrence (5–180 min, or «بدأ») with an optional reason key; it shifts expected times and shows on the board, the TV and the QR page. Sending it to patients is A-09.

No-show counter (SCH-27)
13. Each chart keeps a count of no-shows in this clinic, shown in booking («لم يحضر 3 مرات»), the appointment detail and the chart's appointments card; undoing a no-show decrements it.

Ticket (SCH-28; OD-166, OD-168)
14. A ticket shows the clinic and branch name, the doctor's name or the room label (branch setting), the number, «قبلك N», the expected time, date and time, and a QR code; no patient name or phone. Width 58 or 80 mm per branch (default 80); Vazirmatn, Western digits (OD-20), the tear-off block of spike S3.
15. Tickets print through the browser from an HTML page sized to the roll (printing silently where Chrome runs with kiosk printing; the setup note says how); «إعادة طباعة» prints it again; an offline ticket is marked «مؤقت».
16. The QR holds a public URL with a random 128-bit token per queue entry, expiring at the end of the branch day. The page shows the clinic, the doctor or room label, «الآن», your number, ahead count, expected time and delay; or «انتهى دورك», «تم إلغاؤه», «انتهت صلاحية الرابط». No name, phone, file number or ids; `noindex`; rate-limited per IP; refreshes every 20 s. A token minted offline shows «لم تتم المزامنة بعد» until synced.

Waiting-room screen (SCH-29; OD-167)
17. «شاشة الانتظار» shows, per doctor or room of the branch (chosen per screen): the number in room, the next three numbers, the delay; a full-screen flash of the number and room for ~8 s on each call and the last 5 calls; the time. Numbers and room labels only, never names (first-name mode is A-10). Dark theme by default, 16:9 at 1280×720 and 1920×1080.
18. Tier 1: reception opens the screen as a second window on its own PC; it follows the reception's state through `BroadcastChannel` and keeps working offline.
19. Tier 2: a paired device (Android TV box, Fully Kiosk). The owner adds «شاشة» to a branch and enters the 6-digit code the device shows (valid 10 min); the device gets a revocable token for that screen only, which reads only the screen's numbers. Updates arrive through Centrifugo (ADR-0015: per tenant × branch channels, short-lived JWTs, signals after commit, refetch, history recovery) with polling every 15 s as fallback. Reception sees each screen's status: online, last seen, last call shown.
20. Reception, doctor and screens see a change within 2 s on a LAN.

Offline reception (SCH-31 to SCH-34; OD-170; ADR-0031)
21. A reception device that synced today keeps its branch's today in IndexedDB (appointments, queues, ticket numbers, charts of today's patients, doctors, rooms, settings; the queue of every shift of the day, not only the one shown), pulled as a snapshot plus changes since a commit-ordered counter through `withTenant()`, and requests persistent storage.
22. Offline it can: register a chart with a provisional file number «مؤقت», add a walk-in, mark arrival, «التالي», skip, recall, move, emergency, no-show and its undo, record a delay, print tickets and the day list (A4, SCH-30), and drive the tier-1 screen. A doctor's second shift works too when the outage lasts into it: the board turns to it by the device's clock as the server's would. Booking, rescheduling, settings and everything else need the network and say so.
23. Each change is a command with a client UUID, kept in order and uploaded to one command endpoint; a replay returns the stored result; a network error retries the same ids; a 401 keeps the queue until sign-in; sign-out warns about pending changes and then deletes the store.
24. The server is the authority: numbers and file numbers come from its counters in upload order and remaps are returned; a command whose target changed meanwhile (cancelled online, already called) is returned as a conflict, never dropped. «بعد المزامنة» lists every remap and conflict with «إعادة طباعة» for changed tickets.
25. A chart registered offline runs A-03's duplicate check at sync; probable duplicates are listed for the owner's merge (A-03).
26. The banner shows the time offline and pending changes; it returns to «متصل» when the queue is empty.
27. Device ids are issued by the server per member and device and bound into the token; a command naming another device is refused. A command carries its device time; the server records both times.
28. The chart replay hash becomes keyed (HMAC with a server key) before offline registration (backlog A-03-02 L3).

Settings and audit
29. Per doctor × branch: walk-in rule and N, the doctor's default room; per branch: ticket width, doctor name or room label on tickets and screens; screens (add, pair, rename, choose doctors or rooms, revoke).
30. Audit rows (no names, phones or notes): arrival, call, done, no-show (manual or system) and undo, emergency (reason key), manual move, delay, screen paired and revoked, offline batch synced (count, remaps, conflicts).

Amendments from the design slice (A-05-01; owner 2026-12-01; the drawings and [the screen contract](A-05-screen-contract.md) give the detail; G = spec gap, I = improvement in the [slice file](../../slices/A-05-01-design-and-screen-contract.md))

Reception board
31. «الدور اليوم» shows a card per doctor (QueueCard): head with shift, mode, room and waiting count; the delay line; the patient in the room with the number large; «التالي: N» naming the number it calls (I1); «إعادة نداء»; the waiting list in order with expected times and marks as words (emergency, walk-in, late, over capacity, passed number, manual order, «تنتظر منذ 48 د» past 45 minutes (I5), «لم يحضر 3 مرات»); «لم يحضروا بعد» with «حضر» (G2); the day's no-shows with their undo; counts and the last call. With nobody waiting «التالي» becomes «إنهاء الحالي» (done, no call); with nobody in the room and nobody waiting it is disabled (G4).
32. A day summary line (waiting, in rooms, done, no-show, today's average wait) and a search of today's patients (name, last phone digits, file number, sent in a POST body) with «حضر» from the result (I2, I3).
33. The card menu sets the room for the day (G3), records the delay, sends the patient in the room back to waiting (first among the waiting, asked once; G14), opens «مراجع بدون موعد» with the doctor chosen (I4) and prints the doctor's list.
34. Delay reasons are keys `late_start`, `emergency_case`, `long_procedure`, `other`, no free text (G1); the doctor records or clears their own delay from «دوري», and who recorded it shows (G15).
35. A second «التالي» pressed at the same time answers 409 `already_called` with the card and the call, and the screen names the device that called (G5); «التالي» works before the shift starts (G6); recall is refused for 10 s after a call (429 `recall_too_soon`, G24) and the card shows «أُعيد النداء ×N» (I6); «التالي» can be undone for 8 s from its Toast (I8); each card's «التالي» has a keyboard key (F1–F4, I7).
36. A passed queue number re-entering shows «بعد التالي: فات رقمه» (G7). A manual no-show is asked once and allowed any time the same day (G10). The accountant and a support session see the board without actions (G11).
37. The screens strip names each screen «متصلة», «تحديث كل 15 ث», «غير متصلة» with the last time, and the tier-1 window «مغلقة» (G12); «اختبار الشاشة» shows «اختبار» on a screen for 3 s (I9).

Walk-ins, arrival and tickets
38. The walk-in drawer offers only the doctors in a shift now, each with «قبله N · ~الوقت», the place it would take by the rule and the next number (I13); a doctor without a shift now is shown disabled with the reason; a full queue-number shift warns «فوق السعة» without blocking; a shift that ended before saving answers 409 `no_shift_now`.
39. The appointment history shows each move with time, actor and device, and the device time only when it differs by more than a minute; an arrival over 10 minutes late explains that it is placed by arrival; a booking of another day disables «حضر» and «لم يحضر» with the reason and the two ways out.
40. Tickets print «مؤقت» in reverse when made offline and «نسخة» with the time when reprinted; reception reprints from the list, the detail and after sync; the QR code takes a print size in millimetres (30 mm on 80, 26 mm on 58).

Offline
41. Offline numbers and charts show as «م17» and «م-0012» with «رقم مؤقت» (G8); rows changed offline are marked «بانتظار المزامنة» (I11); the offline page lists what works on the device and the pending commands, with the storage state (I12, I15); the offline banner offers «طباعة قائمة اليوم» (I10).
42. «بعد المزامنة» lists number and file remaps (old → new) with reprint, all at once too (I14); conflicts in plain words with device and server times, an arrival on an appointment cancelled online offering «مراجع بدون موعد», a «التالي» already called offering nothing (G9); probable duplicate charts flagged for the owner's merge; each row stays until «تمّت المراجعة» (I16).

Doctor, settings, screens, TV, public page
43. «دوري» needs a connection and says so, disabling its buttons while reception can still call (G13); «التالي» asks once when the patient has been in the room under a minute (I20), and when another patient is in the room or first in the queue by the time of the answer, nothing is sent and the doctor is told that the queue changed; the screen stays awake while open (I21).
44. A walk-in rule change applies from the doctor's next occurrence (G16); a doctor with no default room shows on screens by name (G17); settings show a live example of the order (I18) and print a test ticket (I17).
45. A screen shows up to 4 columns, more alternating in pages of 4 every 10 s (G18, I24); pairing takes the name and what it shows before the code, names the attempts left, locks after 5 and expires after 10 minutes (G19); the TV pairing screen shows a QR opening «إضافة شاشة» with the code filled (I19); a revoked TV returns to pairing saying so (G20); a disconnected TV keeps its numbers with a corner badge and a polling dot (G21); with no shift it shows «لا دوام الآن» and the next shift (G23); each column shows its waiting count (I23); the picture shifts a few pixels every few minutes (I25).
46. The public page says «أنت التالي», «حان دورك · توجّه إلى العيادة 3», notes a «مؤقت» ticket, keeps the last numbers with their time when an update fails (G22), offers the clinic's public phone (I22), and answers a token of the offline format not yet synced with «لم تتم المزامنة بعد» (G25).
47. The TV screen lives at `/tv` and the public page at `/q/<token>`, both in clinic web as their own entry chunks loading no session code (owner, 2026-12-01).

## Edge cases
- A patient with two appointments today (two doctors) is in two queues; arrival is per appointment.
- A doctor with two shifts today has two queues; «التالي» uses the current occurrence.
- A walk-in for a doctor with no shift now is refused (409 `no_shift_now`); an extra shift (A-04) is the way.
- A walk-in in a slot shift holds no calendar time; it enters the queue by the rule (OD-174). A booked patient arriving after a walk-in with an earlier time goes behind it: the walk-in keeps the place its ticket showed (OD-175).
- A cancelled appointment leaves the queue; its number is not reused (A-04 criterion 34).
- An offline command synced after midnight applies to its day, by the device's time corrected with the difference between its clock and the server's. A queue change more than 36 hours old is a readable conflict (`not_today`); a chart registered and money taken or given are accepted up to 7 days (built as recommended, OD-308: the days a device keeps what it could not send), then refused and still shown with the patient, the cash and its day (audit SCH-02).
- One malformed offline command is refused alone; the commands around it are applied (audit PAT-02).
- A sync the next morning keeps its answers for review: they are not cleared with yesterday's rows (audit SCH-01). Refused money stays until it is reviewed, or for 7 days (OD-311), which are counted when the store is opened, at a sign-in, a sign-out or the first snapshot of a day: a computer nobody uses keeps it until then. Past its day, a sign-out nobody chose or a switch of member or branch, only the patient's name and file number, the numbers and the amounts are kept, never the invoice. It is shown to its own member when they sign in on that device in that branch, to nobody else there; «الخروج وحذفها» deletes it. The clinic's audit log keeps the amount and the reason, without the patient, whatever happens to the device; no screen shows that row yet.
- A no-show already set by the system is undone by an offline arrival with a visible conflict line.
- Two offline devices calling «التالي» for one doctor: applied in upload order; the second returns a conflict if its patient was already called.
- Clock skew of a device: order comes from the server; device time is shown only in history.

## Permissions
| Action | Owner | Doctor | Receptionist | Assistant | Accountant | Support session |
|---|---|---|---|---|---|---|
| See the day's queues (`queue.view`) | ✓ | own | ✓ | ✓ | ✓ | read |
| Arrival, walk-in, order, emergency, no-show, delay, tickets (`queue.manage`) | ✓ | own | ✓ | ✓ | – | – |
| «التالي», recall (`queue.call`) | ✓ | own | ✓ | ✓ | – | – |
| Queue settings, screens (`queue.setup.manage`) | ✓ | – | – | – | – | read |
| Offline reception on a device (`queue.offline`) | ✓ | – | ✓ | ✓ | – | – |
Branch-scoped roles act in their branches. A screen token reads its screen only; the QR token reads its entry's public view only.

## Money, abuse and privacy
No money (A-06 adds offline cash on this outbox). Tenant scoping: queue entries, call events, delays, ticket tokens, screens, devices, commands and the change counter carry `tenant_id` with FORCE RLS and isolation cases; the merge step (A-03-08) moves no-show counts and queue entries. Public surface: the QR page and screen reads are unauthenticated or device-token reads that return no personal data; tokens are random, hashed at rest, expiring, revocable; rate limits; pairing codes single-use, 10 min, 5 attempts. Abuse: emergency and manual moves audited; the device binding stops one device's commands posing as another. Never in logs, spans, errors, audit, URLs, the screen or the public page: names, phones, notes, file numbers; the QR token is never logged. Offline store: today and this branch only, deleted at sign-out; a browser closed without «خروج» keeps it until its next load, where it goes when nobody is signed in, and another person's goes when somebody else is. The changes not sent stay, for their own member; with nobody signed in, so do the conflicts and refusals that member has not seen, until the day ends (recommended, waiting for the owner, OD-321). Synthetic data only; the generator adds a day of arrivals and walk-ins.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | Unit tests of the move table; API tests of each move, `invalid_transition`, `not_today`; job test of the auto no-show and its undo |
| 5–8 | Unit tests of the order function (N rule, arrival mode, late arrivals, queue numbers, emergency, manual moves); API tests of walk-in numbers past capacity |
| 9, 10 | Concurrency test: 20 parallel «التالي» → one call per waiting patient, no skip; route matrix: a doctor calls only their queue |
| 11, 12 | Unit tests of the expected time (average, fallback, delay); API tests of delay |
| 13 | API tests: count up on no-show (manual, system), down on undo, moved by merge |
| 14, 15 | Golden images of the 58 and 80 mm tickets (online, offline «مؤقت»); browser print run |
| 16 | API tests: expiry, unknown token 404 without timing difference worth measuring, no personal fields (leak test), rate limit; browser run of the page |
| 17–20 | Playwright: tier-1 window offline; pairing, revoke; realtime update ≤ 2 s; polling fallback with WebSocket blocked; screen response holds no names (leak test) |
| 21–27 | The S1 scenario suite pointed at the real reception module: 2 h offline on two devices, degraded link, token expiry, browser restart, tenant scoping; remaps and conflicts shown; sync-after-midnight case |
| 28 | Unit and API tests of the keyed hash; replay still idempotent |
| 29, 30 | API tests: one audit row per event without personal data; isolation cases for every new table |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (arrival to done; walk-in; emergency; offline walk-in and reprint) |
| Pilot gate | Owner's 2-hour manual run on two devices (OD-37 checklist) and a real-printer run of both widths (OD-39), before the first pilot |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark unless noted.
Reception (desktop, 10-inch tablet):
- **«الدور اليوم»**: a card per doctor of the branch: in room, waiting list in order (number, name, file number, type, arrival, expected time, no-show count, emergency and «فوق السعة» marks), «التالي», recall, delay, room. States: no shifts today, before shift, empty queue, doctor delayed, shift ended, loading, error, read-only, offline.
- **«مراجع بدون موعد» (drawer)**: chart search or quick registration, doctor (only those in a shift now), ticket. States: no shift now, offline (provisional numbers), saved.
- **Arrival** in A-04's list view and appointment detail: «حضر», no-show and undo, history with times and devices.
- **Emergency, delay, move dialogs.**
- **Ticket preview** 58 and 80 mm; offline «مؤقت»; reprint.
- **Offline banner** and **«بعد المزامنة»** list (remaps, conflicts, duplicates to review). States: none, pending, conflicts.
- **Screen status** strip (online, last seen, last call).
Doctor (phone, tablet): **«دوري»**: current patient, next ones, «التالي», recall, «أعِده للانتظار», delay. States: no shift, empty, ended, error.
Settings (owner): **«إعدادات الدور»** (walk-in rule, default room, ticket width, label), **«الشاشات»** (list, add with pairing code, choose doctors/rooms, revoke). States: none, pairing, expired code, offline screen.
Waiting-room screen (TV 1280×720 and 1920×1080, dark): numbers per doctor or room, call flash, last 5 calls, delay; pairing code screen; states: no shift, not connected, revoked, polling.
Public QR page (phone, light and dark): waiting, called, done, cancelled, expired, not yet synced, error.

## Out of scope
Voice calls, voice packs, first-name mode, the call log's played acknowledgement (A-10); offline and online cash and receipts (A-06); sending delay notices and «turn is near» pushes (A-09, A-11); patient QR self check-in (SCH-19, A-11); one-tap follow-up from a visit (SCH-26, A-07); booking offline; a LAN relay box (VOX-21, Later); automatic no-show blocking (Later).

## Open questions
None.
