# A-05-01 Design slice: every A-05 screen and the screen-to-API contract

Status: Done (#227, 2026-12-01; three checkpoints approved by the owner 2026-12-01) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-05-01-design-and-screen-contract`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md), section "Screens" (all of it), criteria 1–30 as seen on screen · Requirements: SCH-16 to SCH-34 (as the spec lists them), VOX-14, VOX-19, VOX-20, VOX-24 visual parts · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, OD-80, OD-163 to OD-173

First slice of A-05 (ADR-0047, ADR-0053): nothing of A-05 is built before its drawings, contract and kept improvements are approved. No product code, so it may run beside the A-04 UI code slices A-04-07 and A-04-08.

## Goal
The owner tests every A-05 screen in Play (arrival to done, a walk-in, an emergency, «التالي» from reception and from «دوري», a ticket of each width, the QR page in every state, the TV flash, pairing a screen, an hour offline with remaps and conflicts after sync), keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-05-02 to A-05-09 build and A-05-11 to A-05-16 draw from.

## Plan
**Research first** (ADR-0053): the repository's research on the reception day, queues, tickets, displays and offline work (`docs/research/README.md`; RN-06, RN-07, RN-11 and the S1, S3, S6 spike results), then Claude's own research where it is thin (clinic and bank queue systems, thermal ticket layouts, waiting-room display practice, offline banners, TV legibility at distance), cited in this file.

Every board as in A-04-01: Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components (RecordList with its queue tones, Drawer «wide», CalendarGrid, Segmented Control, Dialog, PageBanner); `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024, phone 390; TV 1280×720 and 1920×1080 dark; ticket 58 and 80 mm; synthetic names from `@shifa/testing` only; every state reachable; checked for literal colours, unknown tokens and hand-drawn copies before showing. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049).

### Checkpoint 1 — reception day (owner approval, one screen at a time)
`A05Board` «الدور اليوم» (every state of the spec), `A05WalkIn` drawer, arrival in A-04's list view and appointment detail (history with times and devices), emergency, delay and move dialogs, no-show count in booking, detail and chart card, `A05Ticket` preview 58 and 80 mm (online, «مؤقت», reprint), offline banner and «بعد المزامنة» (none, pending, conflicts, duplicates), screen status strip.

### Checkpoint 2 — doctor, settings, TV and public page (owner approval)
`A05MyQueue` «دوري» (phone, tablet), `A05QueueSettings` «إعدادات الدور», `A05Screens` «الشاشات» (pairing code entry, expired code, offline screen, revoke), `A05Tv` waiting-room screen (numbers per doctor or room, call flash, last 5 calls, delay, pairing code screen, no shift, not connected, revoked, polling), `A05Qr` public page (waiting, called, done, cancelled, expired, not yet synced, error).

### Analysis (both checkpoints; Arabic board for the owner, English in the repository)
1. **Screen-to-API contract** `docs/specs/scheduling/A-05-screen-contract.md` in the A-04 form: each screen and state → route, request and response fields, every error and status and the screen's behaviour, permission, owning slice A-05-02 to A-05-09. The offline commands get their own table (command type, payload, result, remap, conflict code). The realtime channels and signal payloads are listed. No name, phone, note or file number in a URL, a signal, the screen or the public page.
2. **Existing API met by these screens** (A-04 appointments, lifecycle and calendar reads, A-03 search and registration, sessions): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once, each with its source, what it adds, lines and slice; kept ones added to the spec as numbered criteria.
4. **Where the unauthenticated pages live** (the TV screen and the QR page): proposed with its reasons (Claude's recommendation: unauthenticated routes of clinic-web in their own entry chunk, no session code loaded), for the owner to keep or change.
5. **Missing components** (candidates: doctor queue card, queue row with marks, big-number tile and call flash for the TV, ticket layout, offline banner, sync result list, pairing code input and display) on their own sheets with every state (ADR-0046).

### Checkpoint 3 — re-plan
`/slice-plan` re-estimates A-05-02 to A-05-13 with the contract and the kept improvements; each slice file gains a "From A-05-01" section with its contract rows and components. The owner approves the final count before A-05-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,400 in the repository (contract ~1,000 with the command table, spec amendments ~200, slice and roadmap updates ~200).

## Stopped at
Checkpoint 1 approved by the owner (2026-12-01), everything kept. All three checkpoints approved by the owner (2026-12-01): checkpoints 1 and 2 kept as drawn, the contract written, criteria 31–47 added, the re-plan approved at sixteen slices. Next: the reviewer agent, then the PR.

## Research (before drawing, ADR-0053)
Repository: [RN-06 §3, §4, §6], [RN-07 §1], [RN-11 §1, §3, §5], [RN-15 §1, §2, §8–§11], [RN-17 §11, §12], spikes S1 (`docs/spikes/s1-offline-sync.md`), S3 (`s3-arabic-output.md`), S6 (`s6-voice.md`), `docs/domain/scheduling-queue.md`, OD-29, OD-37, OD-39, OD-163 to OD-173. What it gives the drawings:
- **Paper is the competitor.** The secretary's notebook of «الدور» is the control point; software is dropped when it is slower than paper. Targets: a walk-in with name, phone and age in 20–30 s; a returning patient found by the last phone digits [RN-11 §1, §3]. No Syrian competitor merges booked patients and walk-ins in one list or prints a walk-in ticket [RN-11 §1, §3].
- **Order and expected time:** emergencies first; bookings by time with a 10-minute grace; one walk-in after every two; the expected time as a sum of expected lengths, recomputed on every change [RN-06 §3].
- **Privacy on screens:** a number and a neutral room label; the destination itself can leak health information [RN-15 §2].
- **Ticket:** printable width 72 mm on 80 mm paper and 48 mm on 58 mm; 9 pt body text fits 58 mm; a 10 mm blank tear-off block is needed; nobody has yet scanned a printed QR [S3]. `@page` sized to the roll and Chrome `--kiosk-printing`, with the driver's paper size matching the CSS [RN-17 §11].
- **Offline:** remaps are common, not rare (20 of 40 tickets in the two-hour run), so «بعد المزامنة» is a main screen with reprint; request persistent storage [S1].
- **Display status** (online, last heartbeat, last call) belongs in reception's view [RN-15 §8, §11].
- Own research (2026-12-01): Qminder TV (up to 21 entries, "+N" overflow, chime, destination) [qminder.com/features/waiting-room-tv](https://www.qminder.com/features/waiting-room-tv/); Waitwhile short ticket ids and the status page [help.waitwhile.com ticket ids](https://help.waitwhile.com/en/articles/12108850-easily-identify-customers-with-service-based-ticket-ids), [status page](https://help.waitwhile.com/en/articles/9949637-the-customer-status-page-real-time-updates-for-your-customers); doctor queue practice (call next, skip, priority, reassign) [healthray.com](https://healthray.com/blog/doctor-appointment-system/from-long-lines-to-fast-care-the-power-of-doctor-queue-management-software/); thermal printable widths [Epson TM-T20II spec](https://www.manualslib.com/manual/896584/Epson-Tm-T20ii.html?page=22); QR size about scan distance ÷ 10, quiet zone four modules [qr-code-generator.com](https://www.qr-code-generator.com/blog/qr-code-distance/); kiosk printing pitfalls [chromium-discuss](https://groups.google.com/a/chromium.org/g/chromium-discuss/c/u-EZS2lfJzY); offline UX: pending items marked, failures stay visible, server-only actions disabled with the reason [Expensify OFFLINE.md](https://github.com/Expensify/App/blob/main/contributingGuides/philosophies/OFFLINE.md), a persistent indicator rather than a snackbar alone [Material offline states](https://m2.material.io/design/communication/offline-states.html), say what the app is doing [web.dev offline UX](https://web.dev/articles/offline-ux-design-guidelines).
- Thin, decided by drawing: recall limits and how long a call stays marked; the share of walk-ins in Syrian clinics; a printed QR scan (OD-39 gate); real Wi-Fi loss (OD-37 run).

## Checkpoint 1 (reception day)
### What is drawn
"Shifa Screens · Clinic web", page "Proposals", below the A-04 rows (from y 61500): one row per screen (desktop 1440 with its state panel, tablet 1024, phone 390), then the two proposed components and their sheets. The design system's canvas copy refreshed to `1796125039-967c` (it now holds CalendarGrid, SlotPicker, SwatchPicker and WeekStrip from A-04-06). Layout from tokens in `a05/a05.css` on top of `a02`–`a04`. Data: «مجمع النجار الطبي», فرع الشهباء, Wednesday 2 December 2026, 10:40; doctors د. لينا العلي (العيادة 1, slots 09:00–13:00), د. باسل الخطيب (العيادة 2, 10:00–14:00, delayed 15 min), د. سامر حداد (العيادة 3, slots 09:00–13:00 and a queue shift 17:00–21:00, capacity 30), د. ديما الأحمد (العيادة 4, queue shift 11:00–15:00, capacity 20); names from the `@shifa/testing` lists.
- `A05Board` «الدور اليوم» (22 states): a card per doctor (QueueCard), the day summary, search in today's patients, «مراجع بدون موعد», «شاشة الانتظار» (tier-1 window), the screens strip. States: reception 10:40, a queue-number shift 18:10 (a passed number placed after the next, a walk-in «فوق السعة» number 31), before the shifts 08:30, after them 14:30 (automatic no-shows with undo, a doctor still in the room after the shift end), nobody waiting, no shifts today (Friday), loading, error; «التالي» busy, called (undo toast), two presses at once, emergency (reason), doctor delay, order (up, down, «تخطٍّ»), no-show, the ticket after «حضر», search; offline (banner, pending marks, a provisional number «م17»), syncing, synced with items to review; accountant read-only, support session.
- `A05WalkIn` «مراجع بدون موعد» (11 states): the wide drawer (a page on the phone): patient (search by the last phone digits, chosen, quick registration with name, family name, phone, age, sex, optional father's name, a similar chart), the doctors in a shift now with «قبله 3 · ~11:20» each (a doctor without a shift now disabled with the reason), visit type, «إضافة وطباعة التذكرة» / «إضافة دون طباعة». States: search, chosen, quick, similar chart, over capacity, saving, saved (number large and the ticket), no doctor in a shift now, the shift ended before saving (409 `no_shift_now`), offline (provisional number and file number), saved offline (ticket «مؤقت»).
- `A05Arrival` (8 states): A-04's list view gains the arrival column («حضر», or status, ticket number and expected time, a reprint icon); the appointment detail gains «حضر», «لم يحضر» and its undo, the no-show count, the ticket reprint and the history with time, actor and device. States: list, booked, waiting, arrived more than 10 min late (placed by arrival), done, no-show with undo, automatic no-show, a booking of tomorrow (409 `not_today`, the buttons disabled with the reason).
- `A05Sync` (6 states): offline (what works on this device, the pending commands in order, storage health), syncing 3 of 7, after sync (numbers changed with old → new and reprint, conflicts in plain words with device and server times, a probable duplicate chart for the owner), nothing to review, sign-out with pending changes (AlertDialog), session expired with changes kept.
- Proposed components: `A05QueueCard` and `A05Ticket` (sources the screens mount), sheets `A05SheetQueueCard` and `A05SheetTicket`.

In Play: the state panel beside each board reaches every state; links join the boards (the board's «مراجع بدون موعد» opens the drawer, «لوحات أخرى» in each panel). A choice inside a bundle component cannot tell the board (the components are islands); those states are reached from the panel.

### Design system check
- Shifa Design System found by name, README read, canvas copy refreshed (tokens.css, tokens.json, bundle.css, bundle.js) and its record updated.
- Real components: Button, IconButton, Menu, Avatar, Badge (visit-queue tones), CountBadge, Callout, PageBanner (offline, sync, support), EmptyState, Skeleton, Toast, AlertDialog, RadioGroup, NumberInput, Select, Input, SegmentedControl, RecordList, DescriptionList, QrCode, Icon. The dialogs with choices inside (emergency, delay, order, ticket) are drawn from the Dialog's tokens with real fields inside, as in A-04; the drawer from the Drawer's tokens (its bundle form takes text fields only).
- Static check of every A-05 file and `a05/a05.css`: 0 literal colours, 0 unknown `--shifa-` names (one local variable, `--tk-w`), no literal lengths. The ticket's font is Vazirmatn from Google Fonts on the ticket only (criterion 14, ADR-0034); the screens use Shifa Sans Arabic.
- Every state rendered in Chromium with a local copy of the canvas runtime (desktop, tablet and phone; light, and dark on the sheets): 0 page errors, 0 unfilled values, nothing wider than its window. The first render found a card showing another doctor's patient in the room (a default leaking into a passed card), an empty button in the syncing banner and conflict explanations cut in a narrow column; all three fixed before publishing.

### Spec gaps (drawn; answers go into the spec after approval)
1. **Delay reasons** (criterion 12 names "a reason key" without keys): `late_start` «تأخّر في البدء», `emergency_case` «حالة طارئة», `long_procedure` «إجراء أطول من المتوقع», `other` «سبب آخر»; no free text.
2. **Where arrival happens:** each card has «لم يحضروا بعد» with «حضر» (and A-04's list and detail), so routine arrivals never leave the board [RN-11 §3].
3. **Setting the doctor's room for the day** (criterion 10 says "set on the board"): the card menu holds «الغرفة اليوم».
4. **«التالي» with nobody waiting:** «إنهاء الحالي» ends the visit without a call; with nobody in the room and nobody waiting it is disabled.
5. **Two presses at once** (criterion 9 "answers the state"): the losing device shows who called which number, and the card shows the new state.
6. **Before the shift:** arrivals wait in order; «التالي» works if the doctor starts early.
7. **A passed queue number** returning (criterion 6): marked «بعد التالي: فات رقمه».
8. **Provisional display:** an offline walk-in shows «م17» and file «م-0012», the badge «رقم مؤقت», the ticket «مؤقت»; after sync «مؤقت 17 ← 19».
9. **What a conflict offers:** an arrival on an appointment cancelled online offers «مراجع بدون موعد»; a «التالي» already called offers nothing but «تمّت المراجعة».
10. **Manual no-show** asks once (AlertDialog) and is allowed any time the same day.
11. **Read-only roles** (accountant, support): the board without any action, the strip without «اختبار الشاشة».
12. **Screen states named:** «متصلة», «تحديث كل 15 ث» (polling), «غير متصلة» with the last time, «مغلقة» for the tier-1 window.

### Improvements (each kept, dropped or changed by the owner; estimates are hand-written lines)
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 1 | «التالي: 13» names the number to be called | own | none · QueueCard · board | ~10 | A-05-10 |
| 2 | Day summary: waiting, in rooms, done, no-show, today's average wait | [RN-11 §1] | `summary` in the board read · none · board | ~80 | A-05-04, A-05-11 |
| 3 | Search today's patients on the board (name, last phone digits, file number) with «حضر» from the result | [RN-11 §3] | `POST /queue/search` (text in the body) · none · board | ~200 | A-05-02, A-05-11 |
| 4 | «مراجع بدون موعد لهذا الطبيب» in the card menu, doctor preselected | own | none · QueueCard · board, drawer | ~30 | A-05-10, A-05-11, A-05-14 |
| 5 | Long-wait mark «تنتظر منذ 48 د» past 45 minutes | own | none (client, from `arrivedAt`) · QueueCard · board | ~40 | A-05-10 |
| 6 | Recall count «أُعيد النداء ×2» | [RN-15 §9] | `recallCount` on the call · QueueCard · board | ~50 | A-05-04, A-05-10 |
| 7 | Keyboard «التالي» per card (F1–F4 in card order) | [RN-15 §9] | none · QueueCard · board | ~80 | A-05-11 |
| 8 | Undo toast for 8 s after «التالي» (maps to «أعِده للانتظار» and «تراجع») | [RN-15 §9] | `POST /queue/calls/:callId/undo` · none · board, «دوري» | ~80 | A-05-04, A-05-11, A-05-15 |
| 9 | «اختبار الشاشة»: a test flash on each screen | [RN-15 §9] | `POST /queue/screens/:id/test` · none · strip | ~90 | A-05-06, A-05-11, A-05-12 |
| 10 | «طباعة قائمة اليوم» in the offline banner (the paper fallback, SCH-30) | [RN-11 §3] | none · none · banner | ~30 | A-05-13 (banner), A-05-16 (the A4 list) |
| 11 | «بانتظار المزامنة» mark on rows changed offline | [Expensify], [web.dev] | none · QueueCard · board | ~40 | A-05-13 |
| 12 | «ما يعمل دون اتصال على هذا الجهاز» card | [web.dev] | none · none · offline page | ~40 | A-05-13 |
| 13 | The walk-in's place and expected time per doctor before saving | [RN-11 §3] | `place` preview per doctor · none · drawer | ~60 | A-05-03, A-05-14 |
| 14 | «إعادة طباعة التذاكر المتغيّرة» for all at once | [S1] | none · none · after sync | ~40 | A-05-16 |
| 15 | Storage health line (persistent storage granted, last snapshot) | [S1] | none · none · offline page | ~40 | A-05-13 |
| 16 | After-sync rows stay until «تمّت المراجعة» | [Expensify] | none (device store) · none · after sync | ~80 | A-05-16 |

Considered and not recommended (not drawn): an expected-time range instead of one time [RN-06 §3] (the spec chose «~10:40»; a range doubles the ticket and screen text); a «needs assistance» flag [RN-15 §10] (a new field of little use at reception); medical alerts on the row [RN-07 §1] (A-03 holds no alerts yet); moving a patient to another doctor (domain impact; a later spec); arriving a family at once (rare); a visit-reason chip on walk-ins (clinical detail typed by reception).

### Owner review, «الدور اليوم» (2026-12-01)
Presented with the research above (paper notebook as the competitor and one merged list [RN-11 §1, §3]; display status at reception [RN-15 §8]). Owner's decision: everything kept as drawn: spec gaps 1–7 and 10–12, improvements 1–9, and QueueCard as drawn on this screen. «الدور اليوم» approved; no redraw needed.

### Owner review, «مراجع بدون موعد» (2026-12-01)
Presented with the research (a walk-in in 20–30 s, found by the last phone digits [RN-11 §3]; remaps common offline [S1]). Owner's decision: everything kept as drawn: the 409 `no_shift_now` answer, spec gap 8 (provisional «م17» and «م-0012», duplicate check at sync), the over-capacity warning that does not block, and improvement 13. A visit-reason field stays out. Screen approved; no redraw needed.

### Owner review, arrival in the list and detail (2026-12-01)
Presented with the research (the Syrian status words [RN-11 §1]; every move timed with its actor, the spec adds the device; the no-show count [RN-06 §4]). Owner's decision: everything kept as drawn: the late-arrival note (criterion 5), `not_today` shown as disabled buttons with the reason and the two ways out, the automatic no-show in the history with its same-day undo, device time shown only when it differs. Family arrival stays out. Screen approved; no redraw needed.

### Owner review, offline and after sync (2026-12-01)
Presented with the research (remaps in half the tickets of the two-hour run and persistent storage [S1]; a persistent indicator [Material]; say what the app does [web.dev]; pending marked, failures kept, server-only actions disabled with the reason [Expensify]). Owner's decision: everything kept as drawn: the banner states, spec gap 9 (what each conflict offers), improvements 10, 11, 12, 14, 15 and 16, the sign-out question and the expired-session state. Screen approved; no redraw needed.

### Owner review, the two components (2026-12-01)
Owner's decision: QueueCard (every state on its sheet, keyboard F1–F4, ~900 lines in A-05-10) and Ticket (80 and 58 mm, normal, «مؤقت», «نسخة», Vazirmatn on the ticket only, ~350 lines in A-05-10, golden images in A-05-07) kept as drawn, with the QrCode change below. **Checkpoint 1 approved (2026-12-01).** The printed QR scan stays for the OD-39 printer gate.

### Component changes (proposed)
1. **QrCode:** used for the ticket's public link as well, with a `size` in millimetres for print (30 mm on 80 mm paper, 26 mm on 58 mm); the drawing scales the 150 px code. ~60 lines in A-05-10.

### Missing components (proposed; each on its sheet, every state, light and dark, Arabic RTL and English LTR, both densities, a 358 px width)
1. **QueueCard** «بطاقة دور الطبيب» (sheet `A05SheetQueueCard`, source `A05QueueCard`): head (doctor, shift and mode, room, waiting count, state badge, menu), the delay line, «في الغرفة» with the number large, «التالي: N» (busy) and «إعادة نداء», the waiting list in order with marks and expected times, «لم يحضروا بعد» with «حضر», no-shows with undo, the footer counts. States: live, delayed, busy, before the shift, nobody waiting, ended, read-only, compact, English, 358 px. Estimate ~900 lines (component, stories, tests, screenshots) in A-05-10.
2. **Ticket** «تذكرة الدور» (sheet `A05SheetTicket`, source `A05Ticket`): 80 and 58 mm at true scale; normal, «مؤقت», «نسخة»; the doctor's name or the room label. Estimate ~350 lines with the print stylesheet in A-05-10; golden images in A-05-07.
- Not new components: the offline and sync banners (PageBanner), the after-sync lists (RecordList), the drawer (the Drawer's tokens with real fields).

## Checkpoint 2 (doctor, settings, TV, public page)
### Research used
The research above, and: doctor-side calling from a phone removes the reception bottleneck; keep the screen awake [RN-15 §8, §9]; walk-in rules vary by doctor and belong to settings [RN-06 §3], queue mode in setup [RN-11 §5]; pairing as Qminder (code on the TV typed into the dashboard) [help.qminder.com](https://help.qminder.com/set-up-your-apple-tv), Screenly (short codes without confusable characters, a new code after reboot) [screenly.io](https://www.screenly.io/docs/screens/reference/pairing-codes/), RFC 8628 (rate limits, the code always shown, an optional QR to the verification page) [RFC 8628 §3.3.1, §5.1, §6.1](https://datatracker.ietf.org/doc/html/rfc8628); TV legibility from 1 in of letter height per 10 ft [digitalsignage.com](https://digitalsignage.com/digital_signage/docs/guides/typography-viewing-distance) and ADA Table 703.5.5 [access-board.gov](https://www.access-board.gov/ada/chapter/ch07): for a 6 m room on a 43-inch TV, secondary text ≥ 100 px and the number now ≥ 200 px at 1080p (drawn 184 and 40–80 px for the column, 448 px in the flash); a call id so a reconnect never replays an old call, the screen never blanked when offline [RN-15 §8, §11]; Fully Kiosk free tier enough for tier 2 [S6]; the status page as Waitwhile's (position, wait, messages) [help.waitwhile.com](https://help.waitwhile.com/en/articles/9949637-the-customer-status-page-real-time-updates-for-your-customers), times as approximate [RN-06 §3].

### What is drawn
Below the checkpoint 1 sheets (from y 79300):
- `A05MyQueue` «دوري» (12 states; phone, tablet): the patient in the room (number large, name, age, type, since when, «فتح الملف»), the next patients with expected times, a sticky bar on the phone (two panes on the tablet) with «التالي: 13», «إعادة نداء», «أعِده للانتظار», the delay button. States: live, delayed, «التالي» busy, called (undo toast), a press under a minute (confirm), «أعِده للانتظار» (confirm), pressed with reception at once, nobody waiting, no shift now, shift ended, connection lost (buttons disabled, reception can still call), error.
- `A05QueueSettings` «إعدادات الدور» (6 states; owner): a row per doctor (walk-in rule «بعد كل N محجوزين» or «حسب الوصول», N 1–10, a live example of the order, default room), the branch's ticket width (80 or 58 mm with the real ticket as a thumbnail), what tickets and screens show (doctor and room, or the room only, with the privacy reason), «طباعة تذكرة تجريبية», the kiosk printing note. States: settings, saved, no doctors, support session (read-only), loading, error. Placed as a tab beside A-04's settings tabs.
- `A05Screens` «الشاشات» (10 states; owner): a card per screen (shows what, state, last seen, last call, device), the tier-1 note (no pairing for the reception's own window), «إضافة شاشة» in three steps (name and doctors or rooms; the 6-digit code; done with «اختبار الشاشة»). States: list, none, step 1, step 2, wrong code (attempts left), expired, locked after 5, paired, revoke question, revoked.
- `A05Tv` «شاشة الانتظار» (10 states; 1920×1080 and 1280×720, dark): a column per doctor or room (now, next three, delay, waiting count), the last 5 calls, the clock. States: numbers, rooms only, more than 4 (pages), call flash 8 s, several calls queued, not connected (corner badge, numbers kept), polling dot, no shift, pairing code (with a QR to the add page), revoked.
- `A05Qr` public page (11 states; phone, light and dark, no app frame): your number, now, ahead, expected time «~», delay, last update with «تحديث», «اتصال بالعيادة». States: waiting, delayed, you are next, called (green, «توجّه إلى العيادة 3»), done, cancelled, link expired, not synced yet, from a «مؤقت» ticket, update failed (last numbers kept with their time), loading.
- Proposed components: TvColumn, CallFlash and PairingCode on sheet `A05SheetTv` (eight specimens at 1280×720); the screen itself is their source.

### Design system check
- Real components as in checkpoint 1, plus OtpInput (the pairing code), MultiCombobox (doctors on a screen), SegmentedControl (walk-in rule), QrCode (pairing). TV sizes are computed from tokens with one scale variable (`--tv`, `--tvu`); no literal colours or lengths, no unknown `--shifa-` names (local `--tk-w`, `--tv`, `--tvu`).
- Every state rendered in Chromium (desktop, tablet, phone; the TV at both sizes; the QR page light and dark): 0 page errors, 0 unfilled values; nothing wider than its window except the settings tab strip on the phone, which scrolls by design (as A-04's). Fixed before publishing: the doctor's delayed times shifted twice, the TV columns cut their last line, the walk-in N field too narrow to show its number.

### Spec gaps (drawn)
13. **Doctor offline:** «دوري» needs a connection (offline is reception's, criterion 22); its buttons are disabled with the reason, and reception can still call.
14. **«أعِده للانتظار»** puts the patient first among the waiting and leaves the room empty until «التالي»; asked once.
15. **Delay from «دوري»:** the doctor records or clears their own delay; who recorded it shows on both.
16. **A walk-in rule change** applies from the doctor's next occurrence; today's queue keeps its order.
17. **Default room «بلا غرفة»:** the screen then shows the doctor's name (criterion 10).
18. **A screen with more than 4 doctors or rooms:** two pages alternating every 10 s, with «صفحة 1 من 2».
19. **Pairing flow:** name and what it shows before the code; a wrong code names the attempts left; locked after 5; expired after 10 minutes; the TV offers a new code.
20. **Revoked:** the TV returns to the pairing screen saying so.
21. **Not connected:** the TV keeps its numbers with a corner badge, never blank; polling shows a small dot.
22. **QR page wording:** «أنت التالي», «حان دورك · توجّه إلى العيادة 3», a «مؤقت» ticket note, a failed update keeps the last numbers with their time.
23. **No shift on the TV:** «لا دوام الآن» with the next shift.
24. **Recall limit** (found while writing the contract): recall is refused for 10 s after a call (429 `recall_too_soon`); the bell shows why.
25. **A public token minted offline** has its own format, so the public read answers «لم تتم المزامنة بعد» (404 `not_synced`) until the command is synced, instead of «انتهت صلاحية الرابط».

### Improvements (checkpoint 2)
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 17 | «طباعة تذكرة تجريبية» beside the width (supports the OD-39 printer gate) | [S3], OD-39 | none · Ticket · settings | ~60 | A-05-15 |
| 18 | A live example of the order under each walk-in rule | [RN-06 §3] | none · none · settings | ~40 | A-05-15 |
| 19 | A QR on the TV's pairing screen opening «إضافة شاشة» with the code filled | [RFC 8628 §3.3.1] | `code` prefill on the add page · PairingCode · TV, screens | ~150 | A-05-06, A-05-12, A-05-15 |
| 20 | «التالي» asks once when the patient has been in the room under a minute (a likely mis-tap) | [RN-15 §9] | none · none · «دوري» | ~40 | A-05-15 |
| 21 | Keep the doctor's screen awake while «دوري» is open (Wake Lock) | [RN-15 §8] | none · none · «دوري» | ~20 | A-05-15 |
| 22 | «اتصال بالعيادة» on the QR page (the clinic's public phone) | [Waitwhile] | `clinicPhone` in the public view · none · QR page | ~30 | A-05-07, A-05-12 |
| 23 | The waiting count under each TV column | [Qminder] | `waitingCount` in the screen read · TvColumn · TV | ~20 | A-05-06, A-05-12 |
| 24 | Paging every 10 s past four columns | own | none · TvColumn · TV | ~80 | A-05-12 |
| 25 | A few-pixel shift every few minutes against burn-in | signage practice (own) | none · none · TV | ~20 | A-05-12 |

Considered and not recommended (not drawn): an idle message area on the TV (needs content management); «اضغط لتفعيل الصوت» and a chime (A-10); «add to home screen» and an app link on the QR page (A-11).

### Where the unauthenticated pages live (analysis 4, for the owner)
Recommended: both in clinic web as their own entry chunks, loading no session code: `/tv` (pairing and display; the device token kept in the browser after pairing) and `/q/<token>` (the public page: under 100 KB, `noindex`, the token never logged, rate-limited). One deploy, one design system, and the tier-1 window is the same `/tv` page fed by `BroadcastChannel`. The alternative, a separate small app per page, doubles builds and checks for no gain at this size.

### Owner review, «دوري» (2026-12-01)
Presented with the research (doctor-side calling [RN-15 §8, §9], Wake Lock [RN-15 §8], «التالي» closes the visit [RN-11 §1]). Owner's decision: everything kept as drawn: spec gaps 13–15, improvements 20 and 21. Screen approved; no redraw needed.

### Owner review, «إعدادات الدور» (2026-12-01)
Presented with the research (walk-in rules per doctor [RN-06 §3], room label for privacy [RN-15 §2], driver paper size [RN-17 §11]). Owner's decision: everything kept as drawn: spec gaps 16 and 17, improvements 17 and 18. Screen approved; no redraw needed.

### Owner review, «الشاشات» (2026-12-01)
Presented with the research (Qminder, Screenly, RFC 8628; 6 digits for 10 minutes and 5 attempts suits a TV remote). Owner's decision: everything kept as drawn: spec gaps 18–20, improvement 19, the tier-1 note. Screen approved; no redraw needed.

### Owner review, the waiting-room TV (2026-12-01)
Presented with the research (letter height per viewing distance and ADA 703.5.5, contrast 7:1, call ids and never blank [RN-15 §8, §11], Fully Kiosk [S6], Qminder counts and paging). Owner's decision: everything kept as drawn: spec gaps 21 and 23, improvements 23–25, and the components TvColumn, CallFlash and PairingCode. Screen approved; no redraw needed.

### Owner review, the public QR page and where the public pages live (2026-12-01)
Presented with the research (patients wait without knowing their turn [RN-11 §1], wait outside and come back [RN-06 §3], times approximate, Waitwhile's status page). Owner's decision: everything kept as drawn: spec gap 22, improvement 22; and the recommendation on analysis 4: `/tv` and `/q/<token>` in clinic web as their own entry chunks with no session code. **Checkpoint 2 approved (2026-12-01).**

### Missing components (checkpoint 2)
3. **TvColumn** «عمود الشاشة»: room or doctor, now, next three, delay, waiting count; quiet when not started. ~250 lines in A-05-10.
4. **CallFlash** «النداء»: the number and room full screen for 8 s, queued calls, no pulse under reduced motion. ~200 lines in A-05-10.
5. **PairingCode** «رمز الربط»: six large digits left to right with the QR and the time left. ~120 lines in A-05-10.

## Checkpoint 3 (re-plan)
- Review (reviewer agent, 2026-12-01): three blocking findings fixed: the API slice plans' old route names mapped to the contract in each «From A-05-01» section; the history keeps A-04's `action` field and values and gains the queue values; «إنهاء الحالي» answers 200 with `call: null` (409 `nobody_waiting` only when the room is empty too). Non-blocking ones fixed: rows for the doctor's list print, reopening a done visit (criterion 2; the done detail gains «تراجع: أعِده إلى الغرفة» on the drawing), and device registration; `occurrence_not_live` defined; privacy wording; the pairing poll in a POST body with the device token returned once; the slot ticket number lives in A-04's `queue.number`; owners and totals; citations; `queue.offline` in the spec's permissions table.
- Contract written: `docs/specs/scheduling/A-05-screen-contract.md` (every screen and state of both checkpoints, the offline command table, realtime signals, the existing API met). Two spec gaps found while writing it (24, 25) and one drawing changed: the duplicate rows of «بعد المزامنة» carry «أُحيل إلى المالك» instead of a button, since the server flags them at sync (owner told 2026-12-01). Improvement 3's search goes in a POST body, never a URL.
- Spec amended with criteria 31–47 (every kept gap and improvement, and where the public pages live).
- Re-estimate: API slices 02 ~4,600 (two checkpoints), 03 ~4,100, 04 ~4,100, 05 ~3,500, 06 ~3,700, 07 ~2,800, 08 ~3,200, 09 ~4,650 (two checkpoints); components 10 ~2,300; the three UI slices came to ~5,600, ~5,800 and ~5,300.
- **Owner's decision (2026-12-01): sixteen slices.** Each UI slice split in two within the PR budget: A-05-11 «الدور اليوم» (~2,900) and A-05-14 walk-ins and arrival (~2,700); A-05-12 tickets, QR page and TV (~3,200) and A-05-15 «دوري» and settings (~2,800); A-05-13 offline store and actions (~2,800) and A-05-16 after sync (~2,500). Existing ids kept; the new slices take 14–16. Total ~51,250 lines (design 1,400, API 30,650, components 2,300, UI 16,900; the second UI pair is 6,000 against 5,800 before the split, each half checking its own contract rows). Every later slice file has a «From A-05-01» section with its contract rows, criteria and components.

## Evidence
- Owner approval per checkpoint: checkpoint 1 approved 2026-12-01; checkpoint 2 approved 2026-12-01 (every gap, improvement and component kept, public pages in clinic web); checkpoint 3 approved 2026-12-01 (sixteen slices).
- Design system check: checkpoint 1 above (2026-12-01). Checkpoint 2 above.
- Renders: every state of every A-05 board in Chromium with a local copy of the canvas runtime (three sizes; the TV at both; light and dark on sheets and the QR page): 0 page errors, 0 unfilled values.
- `pnpm verify` (fast, affected): all green (format, instructions, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test, e2e skipped: nothing it covers changed). Docs-only: CI runs `verify (full)`.
- Reviewer agent (2026-12-01): 3 blocking and 12 non-blocking findings, all fixed in this slice (Checkpoint 3 above).

## Notes for the next session
- The A-04 contract (`docs/specs/scheduling/A-04-screen-contract.md`) is the form to copy; A-04-01 is the model slice.
