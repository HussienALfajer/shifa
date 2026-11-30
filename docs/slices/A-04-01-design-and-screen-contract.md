# A-04-01 Design slice: every A-04 screen and the screen-to-API contract

Status: In progress (checkpoint 1 drawn, awaiting the owner) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-04-01-design-and-screen-contract` (built in a cloud session on its assigned branch, `docs/process/cloud-sessions.md` §4)
Spec: [A-04](../specs/scheduling/A-04-appointments.md), section "Screens" (all of it), criteria 1–20 as seen on screen · Requirements: SCH-01 to SCH-06, SCH-09, SCH-13 to SCH-16, SCH-18, PLT-04, PLT-47 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, OD-70, OD-80, OD-149 to OD-155

First slice of A-04 (ADR-0047): nothing of A-04 is built before its drawings, contract and improvements are approved. It writes no product code, so it may run beside the A-03 UI code slice A-03-10.

## Goal
The owner tests every A-04 screen in Play (book a slot, book a queue number, lose a race for a slot, overbook, add leave and see the bookings to move), decides each proposed improvement knowing its cost, and approves a written screen-to-API contract. The API slices A-04-02 to A-04-05 then build and test against it, the component slice A-04-06 builds the approved components, and the UI code slices A-04-07 and A-04-08 build the screens.

## Plan
Every board as in A-03-01: Shifa Design System found by name and README read first (canvas copy refreshed), Shifa Guide rules, real bundle components (Time Input slot grid of OD-70, Drawer «wide», RecordList, RecordHeader, DataTable, Segmented Control, Date Picker), `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024 (reception), phone 390 (a doctor's own calendar and booking); synthetic names from `@shifa/testing` only; every state reachable by its action or a state panel outside the frame; checked for literal colours, unknown tokens and hand-drawn copies before showing, result written here. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049). Times shown in the branch zone in the OD-62 format.

### Checkpoint 1 — reception: calendar and booking (owner approval)
- `A04Calendar` «المواعيد»: day view (a column per doctor of the active branch), week view of one doctor, date navigation, «اليوم», doctor filter; slot appointments as blocks in the type's colour (overbooked marked «إضافي»), queue shifts as one block «13 من 30» with its numbers in order; leave and closures shaded. States: no doctor has hours («اضبط أوقات العمل»), day off, closure, loading, error, a doctor seeing only their own, accountant read-only, support session, branch-scoped member.
- `A04Book` «موعد جديد» / «نقل» (Drawer «wide»; full page on a phone): patient (A-03 search, or quick registration in the same flow), doctor, type, date, the slot grid or the queue shifts with «الرقم التالي 13 · ~18:36», room (chosen automatically, changeable), note (≤ 200, administrative), source «هاتف» / «حضوري». States: no free slot that day (next free day offered), shift full, `slot_taken` («هذا الوقت حُجز للتو», the grid refreshed), `outside_hours`, overbook offered when allowed and the confirmation, saving, offline (never saves silently), no answer (safe retry with the same id), saved.
- `A04Detail` (Drawer): patient, doctor, type, room, time or number, status, source, «إضافي» mark, history; confirm, reschedule, cancel with a reason, open chart. States: cancelled, `stale` (who changed it, reload), read-only.
- `A04NeedsMoving` «مواعيد تحتاج نقلاً»: list oldest first with the cause (leave, closure, week change, archived room, type limits, doctor left the branch), «نقل» and «إلغاء». State: none.
- `A04ChartCard` «المواعيد» on «ملف المريض» (the dashed place A-03-01 left): upcoming appointments, count of past ones, «موعد جديد». States: none, upcoming only.

### Checkpoint 2 — settings (owner approval)
From 2026-11-30 under [ADR-0053](../adr/0053-design-slice-researched-and-drawn-in-full.md) (OD-156): thorough research first (the repository's and Claude's own), every spec gap answered and every recommended improvement drawn at once with its cost and source, the owner keeps, drops or changes each on the drawing, one screen at a time. Carried from checkpoint 1: the overbooking cap per doctor and shift (improvement 13) belongs in «أوقات العمل»; the booking palette (spec gap 1) in «أنواع المواعيد».
- `A04Hours` «أوقات العمل» (per doctor × branch) and a doctor's own «أوقات عملي»: weekly shifts, several a day, mode «بالوقت» (step) or «بأرقام الدور» (capacity), effective date. States: no doctors, `shift_overlap` (names the other branch), affected bookings warning, saved.
- `A04Exceptions` «الإجازات والاستثناءات»: leave (whole days or a time range), extra shift (times, mode, step or capacity), branch closure with a reason; list by date. States: none, affected bookings count, removed.
- `A04Types` «أنواع المواعيد» and `A04Rooms` «الغرف والكراسي» (owner): lists, add and edit, archive and restore. States: none yet, archived, name taken (after folding).
- `A04BranchZone`: the time zone field in the A-01 branch form.

### Analysis (both checkpoints; Arabic board for the owner, English in the repository)
1. **Screen-to-API contract** in `docs/specs/scheduling/A-04-screen-contract.md`, in the A-03 contract's form: one row per screen and state (route, request and response fields, every error and status and the screen's behaviour, permission, owning slice A-04-02 to A-04-05); every implied route listed or its absence explained. No patient name, phone or note in a URL; slot queries carry no patient data.
2. **Existing API met by these screens** (branches, members and roles for the doctor list, sensitive keys for overbook, A-03 search, quick registration, treating doctors, the chart summary, `permissions[]` and `allowed`): anything unprofessional, assigned to an API slice.
3. **Spec gaps:** each added to the spec after the owner's answer.
4. **Improvements:** each with what it adds (API, component, screens), its estimated lines and the slice that carries it; accepted or declined one by one; accepted ones drawn and added to the spec as numbered criteria.
5. **Missing components** (candidates: a calendar day / week grid with time rows and doctor columns, an appointment block, a queue-shift block, a weekly shift editor row, a colour swatch picker for the booking palette): each on its own sheet with every state, light and dark, RTL and LTR, both densities, and on its screens (ADR-0046).

### Checkpoint 3 — re-plan
`/slice-plan` re-estimates A-04-02 to A-04-08 with the contract and the accepted improvements; each slice file gains a "From A-04-01" section with its contract rows and components. The owner sees and approves the final slice count before A-04-02 starts.

Tests written first: none (no code). The proof is the owner's approval of both checkpoints, the contract reviewed with the spec, and the re-plan.
Estimated hand-written lines: ~1,200 in the repository (contract ~800, spec amendments ~200, slice and roadmap updates ~200); the drawings are in the design project.

## Stopped at
Checkpoint 1 drawn and published (2026-11-30); the owner reviews it one screen at a time. «المواعيد» approved; «موعد جديد / نقل» approved; «تفاصيل الموعد», «مواعيد تحتاج نقلاً» and the chart card approved; **checkpoint 1 approved by the owner as a whole (2026-11-30)**. The owner then set the design-slice rule for the whole project (ADR-0053, OD-156). Next: checkpoint 2 (settings) under ADR-0053, starting with the research. The spec amendments for checkpoint 1's answers (spec gaps 1–18, improvements 1–21) are written into the spec with the re-plan.

## Checkpoint 1 (reception and doctors)
### What is drawn
"Shifa Screens · Clinic web", page "Proposals", below the A-03 rows: one row per screen, the desktop board (1440) with its state panel, then the tablet (1024) and the phone (390), then the two proposed components and their sheets. The design system's copy on the canvas was refreshed to version `1795803185-f463` (its bundle now holds RecordList, RecordHeader, DescriptionList, EditableList and the Drawer «wide» built in A-03-12; tokens unchanged). Layout from tokens in `a04/a04.css` on top of `a02/a02.css` and `a03/a03.css`. Data: «مجمع النجار الطبي», فرع الشهباء, Wednesday 2 December 2026, now 10:40 (Asia/Damascus); doctors د. لينا العلي (slots 09:00–13:00), د. باسل الخطيب (10:00–14:00, leave from 12:00), د. سامر حداد (slots 09:00–13:00 and a queue shift 17:00–21:00, capacity 30); types استشارة جديدة 20 د, مراجعة 15 د, إجراء صغير 45 د, تخطيط قلب 30 د.
- `A04Calendar` «المواعيد» (15 states): the branch's day with a column per doctor (time rows 08:00–21:00, working bands white and the rest shaded, appointment blocks in the type's colour with a check when confirmed, two overlapping blocks side by side with the overbooked one dashed and marked «إضافي», the queue shift as one block «12 من 30» with its numbers in order, leave hatched «إجازة», the now line), the date bar (previous, next, «اليوم»), «يوم / أسبوع», the doctor filter, «موعد جديد», the link «مواعيد تحتاج نقلاً» with its count, and the colour legend. States: reception, owner, a doctor (only their own column, «مواعيدي»), the accountant (read only), a support session, a reception member of one branch (فرع الجميلية), one doctor's week (Saturday to Friday, today marked, a leave day, a full queue, Friday «لا دوام»), one doctor's day (the filter), another day («اليوم» enabled), a branch closure («عطلة رسمية», Callout, no booking), a day off, no hours yet («اضبط أوقات العمل»; for a doctor «أوقات عملي»), loading, error.
- `A04Book` «موعد جديد» / «نقل» (19 states): the wide panel over «المواعيد» on desktop and tablet, a full page on the phone. Sections: المريض (the chosen chart with its next appointment, improvement 1; or search with «اختيار»; or «تسجيل سريع»), الموعد (doctor, type, date, room chosen automatically and changeable, the free times as SlotPicker, or the queue shifts with «الرقم التالي 13 · ~18:36»), تفاصيل (source «هاتف» / «حضوري», a 200-character administrative note); the footer repeats the choice. States: slot chosen, blank, search results, quick registration, queue, computing free times, no free time (the next free day offered), the shift full (the next occurrence offered), slot taken meanwhile (409, the time struck through), outside the hours (409), overbook by a doctor (taken times shown dashed, the Callout), the overbook question (AlertDialog), saving, offline (nothing saved, nothing queued), no answer (safe retry with the same id), saved (slot), saved (queue number), reschedule (the old time struck through), a doctor booking in their own calendar.
- `A04Detail` (11 states): a 400 px panel over «المواعيد», a page on the phone: the patient (name, file number, sex, age, phone), status Badge (the visit-queue tones booked, confirmed, cancelled), «إضافي», the source, the time or the queue number with its expected time, the details (DescriptionList), «تأكيد», «نقل», «إلغاء الموعد», «فتح الملف», and «سجل الموعد». States: booked, confirmed, overbooked, queue number, cancel with a reason (RadioGroup inside the panel), cancelled («موعد جديد لها»), someone else changed it (409 `stale`, who and when), the accountant read only, a support session, loading, not found or hidden.
- `A04NeedsMoving` «مواعيد تحتاج نقلاً» (6 states): the rule (nothing is cancelled automatically), RecordList oldest first with the cause as a Badge (doctor leave, branch closure, hours changed, archived room, the doctor no longer in the branch), the time, the doctor, «إلغاء» and «نقل». States: reception, a doctor (their own only), after a move, none, loading, error.
- `A04ChartCard` (6 states): «ملف المريض» with its «المواعيد» card where A-03-01 left the dashed place: upcoming appointments (date and time or queue number, status, doctor, type, branch; each opens the detail), «5 مواعيد سابقة · آخرها …», «موعد جديد». States: upcoming and past, upcoming only, past only, none, the accountant (no «موعد جديد»), loading.
- Proposed components: `A04CalendarGrid` and `A04SlotPicker` (sources the screens mount), sheets `A04SheetCalendarGrid` and `A04SheetSlotPicker`.

In Play: appointment blocks open the detail, a white working band opens «موعد جديد» (improvement 2), «حفظ الموعد» runs saving then saved, «تغيير» and «تسجيل سريع» switch the patient step, the detail's «تأكيد» and «إلغاء الموعد» act, the state panel reaches every state. A choice inside a bundle component cannot tell the board (the components are islands); those states are reached from the state panel.

### Design system check
- Shifa Design System found by name, README read, canvas copy refreshed (bundle, its stylesheet, tokens.css, tokens.json) and its record updated to `1795803185-f463`.
- Real components on every screen: Button, IconButton, Select, DatePicker, Switch, SegmentedControl, Textarea (with its counter), Input, RadioGroup, NumberInput, Badge (visit-queue tones for statuses), CountBadge, Callout, EmptyState, Skeleton, AlertDialog, PageBanner, Menu, Avatar, Icon, RecordList, RecordHeader, DescriptionList. What no bundle component holds is one of the two proposed components, each drawn once from tokens and mounted from that one source by the screens and its sheet. The form panel stays drawn from the Drawer's tokens (as in A-03), since the bundle's Drawer takes text fields only.
- Static check of every A-04 board, both components, both sheets and `a04/a04.css`: 0 literal colours, 0 unknown `--shifa-` names (local variables only: `--cal-hour`, `--cal-times`, `--cal-offset`, `--hue-bg`, `--hue-fg`); one literal length, the 358 px narrow specimen.
- Every state of the five screens rendered in Chromium on the three sizes, light and dark, with a local copy of the canvas runtime (342 renders): 0 page errors, 0 unfilled values, nothing wider than its window (the calendar scrolls inside its own box when columns do not fit). The first render found text crushed inside 30–45 minute blocks and the now label on the wrong side; both fixed before the result above.

### Spec gaps (answers go into the spec after approval)
1. **The booking palette.** Criterion 3 names "a colour from the fixed booking palette", but the design system has no such tokens. Proposed: the six avatar hues (green, blue, gold, violet, cyan, sand; `shifa-color-avatar-*-bg` and `-fg`, already contrast-tested in light and dark) are the booking palette, stored as a key on the type. Drawn so.
2. **Reaching «مواعيد تحتاج نقلاً».** The spec lists the screen but not its entry. Proposed: a link with a count on «المواعيد» (the calendar answer carries `needsMovingCount`, in the member's scope). Drawn so.
3. **No room for queue bookings.** A queue booking has no fixed time, so it cannot take part in the room's exclusion constraint. Proposed: queue bookings take no room in A-04 (the form says «لا يحتاج الدور غرفة»).
4. **Quick registration in the booking.** Proposed fields: given, father and family names, contact phone, sex, age; the duplicate check of A-03 applies; the rest is completed on the chart later.
5. **Taken times for overbooking.** The free-time route shows taken starts only with `includeTaken`, which needs `appointments.overbook`; anyone else never sees them.
6. **The next free day.** When a date has no free start, the free-time answer gives `nextFreeDate` (within 31 days) and the form offers it as a button.
7. **Cancel reasons.** The four keys of criterion 15 only, no free text (a note could carry clinical or personal detail).
8. **Cancelled queue numbers** are left out of the queue block, so the numbers show a gap (1, 2, 4); never renumbered, never reused (criterion 13).
9. **`stale` names who changed and when** (`updatedByName`, `updatedAt`), as A-03 gap 7.
10. **Source keys:** `phone` and `in_person` («هاتف», «حضوري»); A-05 and A-11 add theirs.

### Improvements (each accepted or declined by the owner; estimates are hand-written lines)
| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 1 | The chosen patient's next appointment in the form («لها موعد في 09/12»), against booking twice by mistake | none (uses the chart card's route) · none · booking form | ~60 | A-04-07 |
| 2 | Book from the calendar: a white working band opens «موعد جديد» with the doctor, date and nearest time filled | none · CalendarGrid link bands · calendar, booking form | ~120 | A-04-06, A-04-07 |
| 3 | The now line on today's day view, with the time in the branch zone | none · CalendarGrid · calendar | ~50 | A-04-06 |
| 4 | The type colour legend under the calendar | none · none · calendar | ~40 | A-04-07 |
| 5 | «موعد آخر للمريضة نفسها» after saving: a new form with the patient kept | none · none · saved state | ~30 | A-04-07 |

### Owner review, calendar (2026-11-30)
The owner reviews checkpoint 1 one screen at a time, as in A-03-01. Before testing «المواعيد» the owner asked where its design came from: it was drawn from the spec (criterion 18 and the screen list), the slice plan, the A-03 frame and the design system, and its time grid from common calendar practice, without reading the repository's research first. The research was then read ([RN-11 §2, §3, §5], [RN-07 §1], [RN-06 §3, §6], [RN-02 §5]) and its findings put to the owner:
- **Today's list is the secretary's control point** in a Syrian clinic (the paper notebook of «الدور»), and booked and walk-in patients must land in one list or the notebook stays beside the software [RN-11 §2, §3]; vendors open on «today's list» and offer month, week, day and list views [RN-07 §1].
- **Dental clinics book by dentist and by chair** [RN-07 §1].
- **A printed day sheet** is the fallback when power or internet fails [RN-11 §3, §5; RN-06 §6].
- The research holds no field study of Syrian secretaries; it recommends interviews [RN-11 §3].

Owner's decision (2026-11-30): improvements 6 to 9 accepted, the month view too (recommended against). Drawn the same day:
- `list` (the new default for reception), `rooms`, `month` and `print` added to the board's states (19 states); tablet opens on the list, the phone still on a doctor's own day.
- Re-checked: the calendar's 19 states × light and dark × three sizes = 114 renders, 0 page errors, 0 unfilled values, nothing wider than its window; the CalendarGrid sheet re-rendered with the room and month specimens; 0 literal colours, 0 unknown tokens. The print sheet's doctor headings first rendered squeezed (the runtime drops `colspan`): changed to one table per doctor.
- Owner's answers after testing (2026-11-30):
  - **Spec gap 1, the booking palette:** a new palette, not the avatar hues. Eight hues (teal, blue, indigo, plum, rose, amber, olive, slate) as proposed tokens `shifa-color-booking-<hue>-bg`, `-fg`, `-border`, light and dark; text on its fill ≥ 6.1:1 and the border on the surface ≥ 3:1 in both themes. Drawn on the canvas from a marked proposal block in `a04/a04.css` (the only literal colours there) until A-04-02 adds them to `packages/tokens`; swatches on the CalendarGrid sheet. Types: استشارة جديدة teal, مراجعة blue, إجراء صغير amber, تخطيط قلب plum.
  - **Spec gap 2, reaching «تحتاج نقلاً»:** the owner asked for it to be clearer, since it is work that must be done. Now a warning Callout bar across the calendar, the whole bar a link («4 مواعيد تحتاج نقلاً», the causes, «لا يُلغى شيء تلقائيًا»; for a doctor, their own count), and a side-menu item «تحتاج نقلاً» with its count on every A-04 screen.
  - **Previous and next arrows were reversed** (owner's catch): in RTL «السابق» sits on the right and points right (`caret-back`), «التالي» on the left points left (`caret-forward`). Fixed.
  - Spec gap 8 (cancelled queue numbers leave a gap, never renumbered) kept as drawn; the owner did not ask for a change.
  - Improvements 2, 3 and 4 accepted. CalendarGrid approved, with its room columns and month mode.
- Re-checked after these changes: all five A-04 boards (every state, three sizes, light and dark: 366 renders), 0 page errors, 0 unfilled values, nothing wider than its window; unknown token names only the 24 proposed booking tokens.
- «المواعيد» approved (2026-11-30).

| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 6 | «قائمة»: the day's appointments by time (morning slots, then each queue shift with numbers and expected times), status, file number, source; the default view for reception; A-05 later adds arrival and walk-ins to this same list | none (the day answer) · RecordList · calendar | ~250 | A-04-07 |
| 7 | «الأطباء / الغرف» in the day view: a column per room, chair or device, the doctor on each block; queue bookings (no room) only in the doctors' view and the list | `groupBy=room` on the day route, `rooms[]` columns · CalendarGrid room columns · calendar | ~300 | A-04-05, A-04-06, A-04-07 |
| 8 | «طباعة قائمة اليوم»: a light sheet per doctor (time or number, patient, file number, type, an empty «حضر» column), all doctors or one, the phone off by default | none (the day answer) · none · calendar, print dialog | ~150 | A-04-07 |
| 9 | Month view: a cell per day from Saturday with its count, leave and closure marks, a queue fill bar, Fridays «لا دوام»; a press opens that day | `GET /scheduling/calendar/month` · CalendarGrid month mode · calendar | ~400 | A-04-05, A-04-06, A-04-07 |

### Owner review, booking and reschedule (2026-11-30)
Research read first this time ([RN-06 §1, §2, §4], [RN-11 §3], [RN-07 §1]). It confirms the drawn safety (the database refuses a double booking; a retry with the same id cannot book twice; staff-only overbooking; doctor and chair checked together) and sets speed targets the form did not meet: a phone booking in 3 taps or fewer, a new patient registered with name, phone and age in 20–30 seconds [RN-11 §3]; it also recommends a per-doctor allowance for overbooking rather than an open one [RN-06 §1, §4]. Holds while choosing (RN-06 §2) stay with online booking in A-11 (spec, out of scope).

Owner's decisions (2026-11-30):
- Spec gaps 3, 4, 5, 6, 9 and 10 accepted as drawn. Improvements 1 and 5 accepted. SlotPicker approved.
- Improvement 10 accepted: «أقرب وقت متاح» above the times, the first free start from now, on a later day if need be (SlotPicker `earliest`).
- Improvement 11 accepted: the type is chosen automatically (the last type booked for this patient with this doctor, else the doctor's first type), with a hint saying so.
- Improvement 12 accepted: quick registration keeps only given and family names, phone, sex and age required; the father's name marked optional.
- Improvement 13 accepted, a new spec point: **an overbooking cap per doctor and shift** (for example 3), shown on the switch («حجز إضافي · 1 من 3 في هذه الفترة»), set in «أوقات العمل» at checkpoint 2; a full cap disables the switch with the reason (state `overbookFull`), and the API answers 409 `overbook_limit`.
- Found while redrawing: the form offered starts already past (today at 10:40 showed 09:15 to 10:30), against criterion 8. The examples now book tomorrow (Thursday), «أقرب وقت متاح» points to today 10:45, and «لا وقت متاح» moves to Saturday with Monday offered (Sunday is the public holiday).
- Re-checked: the form's 20 states × light and dark × three sizes = 120 renders, 0 page errors, 0 unfilled values, nothing wider than its window. The canvas republish waits for the owner's permission.

| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 10 | «أقرب وقت متاح» | `earliest` (first free start from now, any day within 31) in the free-time answer · SlotPicker `earliest` · booking form | ~80 | A-04-04, A-04-06, A-04-07 |
| 11 | Type chosen automatically | `lastTypeId` per doctor in `GET /patients/:id/appointments` · none · booking form | ~60 | A-04-05, A-04-07 |
| 12 | Shorter quick registration (father's name optional) | none · none · booking form | ~0 | A-04-07 |
| 13 | Overbooking cap per doctor and shift | `overbookLimit` on the schedule, `overbookUsed` and `overbookLimit` in the free-time answer, 409 `overbook_limit` · none · booking form, «أوقات العمل» | ~300 | A-04-03, A-04-04, A-04-08 |

### Owner review, appointment detail (2026-11-30)
Research read first ([RN-11 §1, §4, §5], [RN-06 §4], [RN-02]). It confirms confirm, reschedule and cancel as the local baseline, a full log of team actions as a selling point, and no fines for no-shows. It adds that confirmation in Syria runs over WhatsApp (a day-before reminder to confirm or reschedule) and lists **click-to-send WhatsApp confirmations from the clinic's own phone, before any paid WhatsApp API** as a reception must [RN-11 §1, §5].

Owner's decisions (2026-11-30):
- Spec gap 7 accepted (four cancel reasons, no free text).
- Spec gap 11 accepted and drawn (state `past`): an appointment whose time has passed and is still booked cannot be confirmed or moved; it can be cancelled with a reason or its chart opened; a line says arrival and no-show are recorded from the daily queue (A-05). The API answers 409 `appointment_past` to a confirm or reschedule.
- Spec gap 12 accepted and drawn (state `queueMoved`): a queue booking moved to another shift takes the next number there; its old number is never reused; the move is written in its history with both numbers.
- Improvement 14 accepted (state `whatsapp`): «إرسال عبر واتساب» shows the ready message (name, day, time or number, doctor, clinic, the clinic's phone) and «فتح واتساب» opens WhatsApp on the device with it; the receptionist sends it herself; Shifa sends nothing and keeps no message text. A-09 automates sending later. A spec amendment: this is a link, not a patient notice, so it stays in A-04.
- Improvement 15 accepted: «اتصال» (a `tel:` link) beside the patient on tablet and phone.
- Improvement 16 accepted: the confirmation records its channel («هاتف / واتساب / حضوري», chosen beside «تأكيد», WhatsApp preselected after a message), shown in the history («أُكِّد · واتساب · سمر قدور»).
- Re-checked: the detail's 14 states × light and dark × three sizes = 84 renders, 0 page errors, 0 unfilled values, nothing wider than its window.
- Published and approved by the owner (2026-11-30).

| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 14 | «إرسال عبر واتساب»: the ready reminder and confirmation message opened in the clinic's WhatsApp | `clinicPhone` in the detail answer (the branch phone) · none · detail | ~150 | A-04-05, A-04-07 |
| 15 | «اتصال» on tablet and phone | none · none · detail | ~20 | A-04-07 |
| 16 | The confirmation's channel in its history | `channel` (`phone`/`whatsapp`/`in_person`) on confirm and in `history[]` · none · detail | ~60 | A-04-05, A-04-07 |

### Owner review, «مواعيد تحتاج نقلاً» (2026-11-30)
The research has nothing on such a list itself; nearby it records date overrides for holidays [RN-06 §1], Roshtah's bulk notice to a shift's patients as a feature to match [RN-11 §1], and freed slots feeding a waitlist [RN-06 §4] (the waitlist is Later in the spec). The proposals were marked as inferences where they were.

Owner's decisions (2026-11-30), drawn and published, screen approved:
- Spec gap 13: nearest appointment first (the most urgent); each cause badge carries its date («إجازة الطبيب · أُضيفت 30/11»).
- Spec gap 14: the list is computed, never stored; an appointment leaves it by itself when its cause goes (the leave removed, the room restored).
- Spec gap 15: patient notices stay in A-09; for now the WhatsApp link of improvement 14.
- Improvement 17: filters by cause and by doctor, with counts (state `filtered`).
- Improvement 18: «إبلاغ عبر واتساب» in each row and on the success line after a move.
- Improvement 19: «نقل إلى …» shows the nearest free time with the same doctor and type (another room if the room was archived) and moves after a question (state `moveAsk`); the calendar icon opens the reschedule form for another time; a row with no near time says so.
- Improvement 20: «اتصال» in each row on tablet and phone.
- Moving a whole day at once: not added (recommended against; the owner agreed with the table).
- Layout found while checking: rows with five tools crushed the name on the phone and cut the time and doctor on the tablet (the sweep did not see it, the list clips its own overflow). The tablet now uses the two-line rows with the tools; on the phone each row opens the appointment detail (which holds move, cancel, WhatsApp and call) and shows the nearest time in its second line. Re-checked: 8 states × light and dark × three sizes = 48 renders, 0 errors; the phone and tablet lists of every A-04 screen looked at by eye.

| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 17 | Filters by cause and doctor with counts | `cause`, `doctorId` filters and `counts` in the list answer · none · needs moving | ~120 | A-04-05, A-04-07 |
| 18 | «إبلاغ عبر واتساب» per row and after a move | none (as improvement 14) · none · needs moving | ~80 | A-04-07 |
| 19 | «نقل إلى أقرب وقت» per row | `nearest` (start, room) per item, from the free-time function · none · needs moving | ~150 | A-04-04, A-04-05, A-04-07 |
| 20 | «اتصال» per row on tablet and phone | none · none · needs moving | ~20 | A-04-07 |

### Owner review, the chart card «المواعيد» (2026-11-30)
Research: a chart holds the patient's appointments at the Syrian competitors [RN-11 §1]; the next visit from a treatment plan is A-07 [RN-07]; a per-patient no-show count belongs with no-shows in A-05 [RN-06 §4].

Owner's decisions (2026-11-30), drawn and published:
- Spec gap 16: the past count leaves cancelled ones out and names them apart («5 مواعيد سابقة · 2 ملغاة»).
- Spec gap 17 (state `doctor`): a doctor sees their own appointments in full and a colleague's by date and doctor name only (no type, no note, not openable, Badge «طبيب آخر»), so OD-155 holds while the doctor knows a visit is near.
- Spec gap 18 (state `branchScoped`): a member scoped to one branch sees an appointment in another branch read-only, the branch named on the row.
- Improvement 21 (state `history`): «كل المواعيد» under the card opens a panel with every appointment of the patient, newest first, paged, with status, «مضى», doctor and type, and the cancel reason.
- A no-show count on the card: deferred to A-05 (it needs the «لم يحضر» state).
- Found while checking: the full list first used the DataTable, whose status and reason columns fell off the 550 px panel; changed to two-line RecordList rows, every field visible. Re-checked: 9 states × light and dark × three sizes = 54 renders, 0 errors.

| # | Improvement | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|
| 21 | «كل المواعيد»: the patient's full appointment history, paged | `GET /patients/:id/appointments/history?page=` · none · chart card panel | ~200 | A-04-05, A-04-07 |

### Component changes (proposed)
1. **RecordList: visit-queue tones in a row's badges.** The screens show appointment statuses with the Badge's locked visit-queue tones (`queue-booked`, `queue-confirmed`, `queue-cancelled`) inside RecordList rows (the chart card); the bundle renders them, but `RecordListItem` types its badge tone without them. Widen the type and add the case to its sheet and stories. Estimate ~40 lines in A-04-06.

### Missing components (proposed; each on its sheet, every state, light and dark, Arabic RTL and English LTR, both densities, a 358 px width)
1. **CalendarGrid** «شبكة التقويم» (sheet `A04SheetCalendarGrid`, source `A04CalendarGrid`): time rows and a column per doctor (day) or per day (week); working bands (links to book unless read-only), hatched leave and closure with a label, a day off, appointment blocks in the type's hue (time, name, type; three heights: one line under 45 minutes, two under 60, three from 60), «إضافي» dashed, confirmed with a check, two overlapping side by side, the queue block («12 من 30», its numbers, «+ 4»; full in the warning colour), the now line, today's column marked; loading and empty; scrolls sideways when columns do not fit (150 px each). Room columns (an icon in place of the avatar) and a month mode (improvements 7 and 9) added at the owner's review. Estimate ~900 lines (component, stories, tests, screenshots) in A-04-06.
2. **SlotPicker** «اختيار الوقت» (sheet `A04SheetSlotPicker`, source `A04SlotPicker`): the TimeInput slot grid (OD-70, OD-73) laid flat in the form, free starts only, grouped by part of the day; states free, chosen, taken (for overbooking), gone (taken meanwhile); in queue mode the shifts with a fill bar, «الرقم التالي 13 · ~18:36» or «ممتلئ»; loading, empty with the next free day. One radio group, arrows move (code). Estimate ~400 lines in A-04-06.
- Not new components: the patient step (Input, RecordList, the A-03 quick registration fields), the detail panel (DescriptionList, Badge, RadioGroup, the Drawer's tokens), «مواعيد تحتاج نقلاً» (RecordList with tools), the chart card (RecordList, RecordHeader).
- Candidates left for checkpoint 2: the weekly shift editor row and the colour swatch picker.

## Evidence
- Checkpoint 1 renders (2026-11-30): five A-04 boards, 57 states × light and dark × three sizes = 342 renders in Chromium with a local copy of the canvas runtime, 0 page errors, 0 unfilled values, nothing wider than its window; both sheets rendered with 0 page errors.
- Token and component check (2026-11-30): 0 literal colours, 0 unknown tokens on the five boards (all sizes), both components, both sheets and `a04/a04.css`.
- Owner approval per checkpoint: —
- Improvements accepted / declined: —

## Notes for the next session
- The A-03 contract (`docs/specs/patients/A-03-screen-contract.md`) is the form to copy; A-03-01 is the model slice.
