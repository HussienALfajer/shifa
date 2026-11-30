# A-04-01 Design slice: every A-04 screen and the screen-to-API contract

Status: Planned · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-04-01-design-and-screen-contract`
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
Not started.

## Evidence
- Owner approval per checkpoint: —
- Design system check (literal colours, unknown tokens, renders): —

## Notes for the next session
- The A-03 contract (`docs/specs/patients/A-03-screen-contract.md`) is the form to copy; A-03-01 is the model slice.
