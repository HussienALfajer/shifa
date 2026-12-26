# Spec A-04: appointments — working hours, exceptions, types, rooms, slot and queue-number modes, booking without double-booking

Status: Approved by the owner 2026-11-30; amended with criteria 21–38 from the design slice A-04-01 (owner 2026-11-30) · Date: 2026-11-30 · Risk tier: T0 (tenancy/RLS, permissions, migrations, database constraints, patient data) · Owner: product owner
Builds on [A-01b](../platform/A-01b-team-roles-branches-switcher.md), [A-02](../platform/A-02-settings-entitlements-console.md) and [A-03](../patients/A-03-patients.md) (order: OD-75). Decisions: ADR-0004, ADR-0014, ADR-0031, ADR-0047; OD-62, OD-70, OD-149 to OD-155. One spec by the owner's choice (OD-149), above the usual size. Screens: inventory below; drawn in the design slice before the API (ADR-0047).

## Goal
Each doctor's working week is set per branch, with several shifts a day, each shift either in time slots or in queue numbers with a capacity. Leave, extra shifts and branch closures override the week. Reception (and a doctor for their own calendar) books a patient into a free slot or the next queue number in seconds, and the database itself makes a double booking of a doctor or a room impossible; a deliberate overbooking is a marked, audited exception. This is the booking half of the clinic day; arrival, the daily queue and next-patient are A-05, online booking is A-11.

Requirements: SCH-01 to SCH-04, SCH-05 (the service price link is A-06), SCH-06, SCH-09, SCH-13 to SCH-16, SCH-18 (booked, confirmed, cancelled; the rest A-05), PLT-04 (the branch's time zone and rooms), A-03 criterion 10 (doctors added from appointments), PLT-47 (scheduling events).

## User stories
- Owner → sets Dr. Samer's week in the Azaz branch: Saturday to Thursday 09:00–13:00 «بالوقت», step 15 min; Monday and Wednesday 17:00–21:00 «بأرقام الدور», capacity 30.
- Receptionist → «موعد جديد» for «ريم أحمد», type «استشارة جديدة» (20 min) → picks 10:15 from the free slots → the booking is saved; a second receptionist picking 10:15 at the same moment is told «هذا الوقت حُجز للتو».
- Receptionist → books Wednesday evening → the patient gets «الرقم 13» with an expected time «~18:36».
- Doctor → adds leave «إجازة» for next Tuesday → the four booked patients appear in «مواعيد تحتاج نقلاً» for reception to move.
- Doctor (or a receptionist the owner allowed) → «حجز إضافي» at 10:15 for a patient in pain → saved and marked «إضافي».

## Acceptance criteria
Branch time and rooms (OD-150)
1. Each branch has an IANA time zone (default `Asia/Damascus`), set by the owner in the branch form. All instants are `timestamptz`; weekly hours are wall-clock times of the branch zone; every screen shows times in the branch's zone (OD-62 format).
2. The owner manages rooms «الغرف والكراسي» per branch: name (unique in the branch after Arabic folding), kind (غرفة، كرسي أسنان، جهاز), order; archived, never deleted. An archived room is not offered; its future appointments are listed for moving (criterion 13).

Appointment types (SCH-05, SCH-06)
3. The owner manages «أنواع المواعيد» per clinic: Arabic name (unique after folding), duration 5–240 min, buffer after 0–60 min, a colour from the fixed booking palette, optionally the doctors who offer it (all by default) and the rooms it can use (none by default). Archived, never deleted; booked appointments keep their type.

Working hours and exceptions (SCH-01, SCH-02, SCH-09; OD-151, OD-153, OD-154)
4. A schedule belongs to a doctor member × branch: weekly shifts (weekday, start, end; several per day, not overlapping), each with a mode: «بالوقت» (slot step 5, 10, 15, 20 or 30 min per doctor × branch, default 15) or «بأرقام الدور» (capacity 1–300). A doctor's shifts may not overlap across the clinic's branches on the same weekday (409 `shift_overlap`).
5. A change to the week takes effect from a chosen date (today by default); appointments already booked keep their time, and those now outside the hours or in a shift of the other mode appear in «مواعيد تحتاج نقلاً».
6. Exceptions: doctor leave (whole days or a time range), an extra shift on a date (times, mode, capacity or step), and a branch closure (whole days, all doctors of the branch, with a reason such as «عطلة رسمية»). Exceptions override the week; leave and closure win over an extra shift.
7. Who sets them: the owner and the receptionist for every doctor and branch closures; a doctor for their own week and exceptions (`schedules.manage`, `schedules.manage_own`).

Free time (SCH-03, SCH-06; OD-154)
8. Free slots are computed on request, never stored: for a doctor, branch, type and date range (≤ 31 days), the starts at the step from each slot shift's start where start + duration + buffer fits in the shift, the doctor has no active appointment overlapping it, and — when the type lists rooms — at least one listed room is free; past starts (branch zone) are not offered.
9. For queue shifts the same request returns each occurrence with its capacity, numbers taken and the next number's expected time (shift start + (number − 1) × shift length ÷ capacity).

Booking (SCH-13 to SCH-16, SCH-18; OD-152, OD-155)
10. «موعد جديد» books a chart (A-03 search, or quick registration in the same flow) with a doctor, branch, type, and either a start (slot shift) or a queue shift occurrence, an optional room (chosen automatically among the type's free rooms, changeable) and an optional note (≤ 200 characters, administrative, not clinical). Source: «هاتف» or «حضوري» (A-05 adds walk-in, A-11 app and web). The doctor joins the chart's treating doctors (A-03 criterion 10).
11. The appointment id is a UUID chosen by the client; a replayed create with the same id and body returns the stored appointment (SCH-13), so A-05's offline outbox needs no schema change.
12. Overlapping active appointments of one doctor, or of one room, are rejected by PostgreSQL exclusion constraints (`tstzrange` of start to end + buffer, `btree_gist`), whatever the branch; a conflict answers 409 `slot_taken` with the Arabic message «هذا الوقت حُجز للتو». A start outside the doctor's hours answers 409 `outside_hours` (an extra shift is the way to work outside them).
13. In a queue shift each booking takes the next number at once: one counter per doctor × shift occurrence, no duplicate under concurrent saves, never reused after a cancellation; a full shift answers 409 `shift_full`.
14. «حجز إضافي» (`appointments.overbook`, sensitive: owner and doctor by default, switchable per member) books over a conflict or past capacity; the appointment is marked overbooked, left out of the exclusion constraints, takes the number after the last, and is audited.
15. Statuses in A-04: booked «محجوز» → confirmed «مؤكد», and cancelled «ملغى» with a reason (طلب المريض، العيادة، إجازة الطبيب، أخرى). Rescheduling «نقل» keeps the id and frees the old time; a confirmed appointment that is moved returns to booked «محجوز», its old confirmation and channel kept in the history, and reception confirms the new time (OD-162); each change records who and when. Arrival, waiting, in room, done and no-show are A-05.
16. «مواعيد تحتاج نقلاً» lists every future active appointment that no longer fits (leave, closure, week change, archived room or type limits, a doctor removed from the branch), nearest first (criterion 36), with «نقل» and «إلغاء» each; nothing is cancelled automatically (OD-152). Patient notices are A-09. Recommended, waiting for the owner (OD-313): a booking whose time passed under a doctor's leave or a closure is not a no-show (A-05 criterion 4); it stays in the list for 30 days, after the future ones, with «مضى وقته», and can only be cancelled.
17. Edits, reschedules and cancellations send `expectedUpdatedAt`; a change after someone else's answers 409 `stale`.

Calendar and chart (OD-155)
18. «المواعيد» shows a day view (a column per doctor of the active branch) and a week view of one doctor; slot appointments as blocks in the type's colour, queue shifts as a block with «13 من 30» and its numbers in order; leave and closures shaded. Owner, receptionist, assistant and accountant see every doctor; a doctor sees and books only their own calendar.
19. The chart summary «ملف المريض» gains an «المواعيد» card: upcoming appointments and the count of past ones, with «موعد جديد».

Audit (PLT-47)
20. Audit rows (no names, phones or notes): appointment created (overbooked flag), rescheduled, confirmed, cancelled (reason code); schedule changed; exception created and removed; type and room created, edited, archived and restored; branch time zone changed.

Amendments from the design slice (A-04-01; owner 2026-11-30; the drawings and [the screen contract](A-04-screen-contract.md) give the detail; G = spec gap, I = improvement in the [slice file](../../slices/A-04-01-design-and-screen-contract.md))

Branch, rooms and types
21. The booking palette is eight keys (`teal`, `blue`, `indigo`, `plum`, `rose`, `amber`, `olive`, `slate`) with tokens `shifa-color-booking-<key>-bg`, `-fg`, `-border` in light and dark (text on fill ≥ 6.1:1, border on the surface ≥ 3:1); each key has an Arabic name shown beside the colour; a colour may repeat across types (G1, G32).
22. The branch form's time zone is chosen from a short list led by `Asia/Damascus` or any IANA zone by search, with the branch's current time shown; when the new zone's offset differs, a preview gives the future appointments shown at another hour and those that fall outside the hours (instants kept, weekly hours wall-clock); each branch card shows its zone and current time (G36, G37, I36).
23. Rooms are managed per branch from a branch select; their order is the column order of the calendar's room view (`PUT` the whole order); renaming keeps appointments; the list shows the types that require each room and today's count; archiving previews the future appointments it sends to «مواعيد تحتاج نقلاً» (G33–G35, I35).
24. Types are listed alphabetically in booking, the patient's last type with the doctor first (G29, I11); each type shows as its calendar block, with light and dark previews in its form (I31, I34); a duration or buffer change applies to new bookings only (G30); removing a doctor or room from a type previews and then sends future appointments that no longer fit to «مواعيد تحتاج نقلاً» (G31); the list gives each type's use count and last use (I33); a clinic with no types may add a starter set per specialty (general, dental, orthopedics; I32).

Working hours and exceptions
25. «إعدادات المواعيد» holds four tabs (hours, exceptions, types, rooms; reception sees the first two); a doctor reaches «أوقات عملي» and «إجازاتي» from «حسابي» (G19).
26. Each doctor × branch schedule has an overbooking cap per shift occurrence, 0–10 (default 2, 0 = no overbooking); the free-time answer gives `overbookUsed` and `overbookLimit`; past the cap an overbook answers 409 `overbook_limit` (I13, G20).
27. A doctor × branch has at most one scheduled change (cancellable; saving another replaces it) and may have a temporary week with an end date (`effectiveUntil`, for Ramadan) after which the usual week returns by itself (G21, I25).
28. Shift validation answers 400 `validation_failed` with a reason (`overlap_same_day`, `end_before_start`, `after_midnight`, `shorter_than_step`, `capacity_range`); `shift_overlap` names the other branch and its times; a doctor without a saved week is «لم تُضبط» and absent from the calendar (G22, G23).
29. The week editor shows the doctor's shifts in other branches (read only), copies a day to other days, starts an empty week from a template or another doctor's week, shows each shift's capacity and the week's hours, and previews how many bookings a save sends to «مواعيد تحتاج نقلاً» (I22–I24, I26, I27).
30. A leave is whole days (from–to) or hours of one day; reasons are keys (leave: `travel`, `sick`, `personal`, `conference`, `other`; closure: `holiday`, `power`, `maintenance`, `other`, with a short text for `other`), for the team only; two leaves, or two extra shifts, of one doctor may not overlap (409 `exception_overlap`); an extra shift inside a leave or closure is saved but not opened; editing or removing an exception recomputes «مواعيد تحتاج نقلاً»; ended exceptions are read-only (409 `exception_past`), and one under way keeps its first day; every form previews its impact; closures offer the upcoming official holidays, Islamic dates marked estimated; «غياب طارئ اليوم» adds a leave from now to the day's end (G24–G28, I28–I30).

Booking
31. Queue bookings take no room (G3). Quick registration asks given and family names, phone, sex and age, the father's name optional, with A-03's duplicate check (G4, I12).
32. Free time never offers a past start; it gives `earliest` (the first free start from now within 31 days), `nextFreeDate` when a date has none, and taken starts only with `includeTaken`, which needs `appointments.overbook` (G5, G6, I10).
33. The booking form shows the patient's next appointment (I1), chooses the type automatically (I11), and after saving offers another appointment for the same patient (I5). Source keys are `phone` and `in_person` (G10).

Lifecycle
34. Cancel reasons are the four keys of criterion 15 only, no free text (G7); cancelled queue numbers leave a gap, never renumbered or reused (G8); `stale` names who changed it and when (G9); a booked appointment whose time has passed cannot be confirmed or moved (409 `appointment_past`), only cancelled (G11); a queue booking moved to another shift takes the next number there, its history keeping both numbers (G12); given another type or note in the same shift it keeps its number, its expected time and its confirmation (a confirmed booking returns to booked only when its shift changes).
35. «إرسال عبر واتساب» opens the device's WhatsApp with a ready message (name, day, time or number, doctor, clinic, the branch phone); Shifa sends nothing and stores no message text (I14, I18); the link is built on the client only and is the one place a patient's phone and name travel in a URL, kept out of telemetry and logs (owner, OD-158). «اتصال» is a `tel:` link on tablet and phone (I15, I20). A confirmation records its channel (`phone`, `whatsapp`, `in_person`), shown in the history (I16).

«مواعيد تحتاج نقلاً» and the calendar
36. «مواعيد تحتاج نقلاً» is reached from a warning bar on the calendar and a side-menu item, each with its count in the member's scope (G2); it lists the nearest appointment first with the cause and its date (G13; passed ones last, criterion 16), computed and never stored, so an item leaves by itself when its cause goes (G14); it filters by cause and doctor with counts (I17) and offers «نقل إلى …» the nearest free time with the same doctor and type after a question (I19); patient notices stay in A-09 (G15).
37. «المواعيد» adds a list view (by time, then each queue shift with its numbers and expected times; the default for reception; I6), a room view (a column per room, chair or device; queue bookings left out; I7), a printed day sheet per doctor without phones by default (I8), and a month view (counts, leave and closure marks, queue fill; I9); today's day view shows the now line (I3) and the colour legend (I4); a free working band opens «موعد جديد» with the doctor and time filled (I2).

Chart card
38. The card's past count leaves cancelled ones out and names them apart (G16); a doctor sees a colleague's appointment by date and doctor only, not openable (G17); a member scoped to one branch sees another branch's appointments read-only with the branch named (G18); «كل المواعيد» opens the patient's full history, paged, with cancel reasons (I21).

## Edge cases and offline
- A doctor working in two clinics: overlap across clinics is not checked (each clinic sees only its own data).
- A branch zone change keeps booked instants; weekly hours stay wall-clock; daylight-saving gaps in a zone are handled by the zone rules (tested with a zone that has them).
- A type longer than the shift is never offered there; a buffer may not cross the shift end.
- A deactivated doctor, or one whose role in a branch ends, keeps booked appointments, which appear in «مواعيد تحتاج نقلاً»; their schedule is archived.
- Cancelling and rebooking the same slot works at once; an overbooked appointment cancelled frees nothing for others.
- Midnight: a shift ends no later than 24:00 of its day.
- Offline: A-04 needs the network; screens show the offline state and never save silently. Offline walk-ins and tickets are A-05 (ids already client-chosen).

## Permissions
| Action | Owner | Doctor | Receptionist | Assistant | Accountant | Support session |
|---|---|---|---|---|---|---|
| See every doctor's calendar (`appointments.view`) | ✓ | own only | ✓ | ✓ | ✓ | read |
| Book, reschedule, confirm, cancel (`appointments.manage`) | ✓ | own calendar | ✓ | ✓ | – | – |
| «حجز إضافي» (`appointments.overbook`, sensitive) | ✓ | ✓ | switchable | switchable | – | – |
| Hours and exceptions of every doctor, branch closures (`schedules.manage`) | ✓ | – | ✓ | – | – | read |
| Own hours and exceptions (`schedules.manage_own`) | ✓ | ✓ | – | – | – | – |
| Types, rooms (`scheduling.setup.manage`); branch time zone (`branches.manage`) | ✓ | – | – | – | – | read |
A branch-scoped role acts in its branches only; charts stay shared across the clinic (A-03). "My patients only" (A-03 criterion 11) is unchanged: booking adds the doctor to the chart.

## Money, abuse and privacy
No money (the type's service price is A-06). Tenant scoping: room, type, schedule, shift, exception, appointment, its status history and the queue counters carry `tenant_id` with FORCE RLS and isolation cases; appointments refer to a chart by `(tenant_id, patient_id)` and register an A-03 merge step (the kept chart takes them). Abuse: slot hoarding by staff (audit per booking, overbook sensitive and marked), double booking (database constraints), stale edits (17). Never in logs, spans, errors, audit or URLs: patient names, phones, notes (one exception, the client-built WhatsApp link of criterion 35, OD-158); slot queries carry no patient data. Synthetic data only; the generator produces schedules and a week of appointments.

## Verification contract
| Criteria | Proof |
|---|---|
| 1 | API and unit tests: default zone, times shown and slots computed in the branch zone, a zone with daylight saving |
| 2, 3 | API tests: folded uniqueness, ranges, archive and restore, type doctor and room limits |
| 4, 5, 6, 7 | API tests: several shifts a day, `shift_overlap` across branches, effective date, each exception kind and precedence, who may edit (route matrix) |
| 8, 9 | Unit tests of the free-time function (multi-shift days, exceptions, buffers, room intersection, past starts, step); API tests of queue occurrences and expected times |
| 10, 11 | API tests: booking each mode, automatic room, note limit, treating doctor added; replayed create returns the stored appointment |
| 12 | Concurrency test: 50 parallel bookings of one slot → exactly 1 created; the others 409 `slot_taken`, or a retryable 503 `service_unavailable` when more come at once than the database's connections serve in time (OD-243), which becomes 409 `slot_taken` when asked again; as many as the connections hold → 1 created, every other 409 at once; the same for one room across two doctors and for one doctor across two branches; `outside_hours` |
| 13 | Concurrency test: two receptionists × 30 bookings of one queue occurrence → numbers 1–30 without duplicates or gaps, the 31st `shift_full`; a cancelled number is not reused |
| 14 | API tests: overbook by an owner, a doctor, a receptionist with and without the switch; flag, number after the last, audit row |
| 15, 17 | API tests: each status change and reason, reschedule frees the old time, 409 `stale` |
| 16 | API tests: each cause lists the appointment; nothing cancelled |
| 18, 19 | API tests: a doctor sees only their calendar, branch-scoped roles their branches; contract test of the chart's appointments card |
| 20 | API tests: one audit row per event without names, phones or notes; isolation cases for every new table; leak test of notes |
| 21–38 | Contract tests of the matching rows of [the screen contract](A-04-screen-contract.md) in the API slice that owns each row; unit tests of the free-time additions (`earliest`, `nextFreeDate`, the overbook cap, `effectiveUntil`); the previews compute and store nothing |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (set a week; book a slot; two receptionists race for one slot; book a queue number; leave moves bookings to «مواعيد تحتاج نقلاً»; overbook) |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web only, Arabic RTL, light and dark; desktop and 10-inch tablet (reception), phone for the doctor's own calendar and booking.
Reception and doctors:
- **«المواعيد» (calendar)**: day view per doctor of the branch, week view per doctor, date navigation, «اليوم», doctor filter. States: no doctor has hours yet («اضبط أوقات العمل»), day off or closure, loading, error, doctor seeing only their own, accountant read-only.
- **«موعد جديد» / «نقل» (wide drawer; full page on a phone)**: patient search or quick registration, doctor, type, date, slot grid (Time Input slot grid, OD-70) or queue shifts with «الرقم التالي 13 · ~18:36», room, note, source. States: no free slot that day (next free day offered), shift full, slot taken meanwhile, overbook offered when allowed, outside hours, saving, offline, saved.
- **Appointment detail (drawer)**: patient, doctor, type, room, time or number, status, source, overbook mark, history; confirm, reschedule, cancel with reason, open chart. States: cancelled, stale, read-only.
- **«مواعيد تحتاج نقلاً»**: list with cause and actions. State: none.
- **Chart card «المواعيد»** on «ملف المريض». States: none, upcoming only.
Settings:
- **«أوقات العمل»**: per doctor × branch weekly editor (shifts, mode, step or capacity, effective date); a doctor's own «أوقات عملي». States: no doctors, overlap refused, affected bookings warning.
- **«الإجازات والاستثناءات»**: leave, extra shifts, branch closures, list by date. States: none, affected bookings count.
- **«أنواع المواعيد»** and **«الغرف والكراسي»** (owner). States: none yet, archived.
- **Branch form**: the time zone field.

## Out of scope
Online booking rules, booking requests and holds (SCH-10 to SCH-12, A-11; OD-149); the daily queue, arrival to done, no-show, walk-ins, emergency priority, next patient, tickets, waiting-room screen, offline reception, the no-show counter, delay notices (A-05); follow-up booking from a visit (A-07); service prices (A-06); patient notices (A-09); recurring series and waitlist (SCH-07, SCH-08, Later); overlap across clinics.

## Open questions
None.
