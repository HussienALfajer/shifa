# A-04-08 UI code 3, settings: hours, exceptions, types, rooms and the branch time zone

Status: Planned (plan refined and approved by the owner 2026-12-01) · Tier: T1 · Branch: `feat/A-04-08-ui-scheduling-settings`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) screens «أوقات العمل» / «أوقات عملي», «الإجازات والاستثناءات» / «إجازاتي», «أنواع المواعيد», «الغرف والكراسي» and the branch form's zone; criteria 1–7 and 21–30 as seen on screen · Requirements: SCH-01, SCH-02, SCH-05, SCH-06, SCH-09, PLT-04 · Decisions: ADR-0032, ADR-0040, ADR-0046, ADR-0047, OD-151, OD-153, OD-154, OD-157

After every API slice (A-04-02 to A-04-05, merged) and A-04-06 (merged). It touches settings pages only, so it may run beside A-04-07 in its own worktree: no schema or API contract change; a contract mismatch found here is fixed in the API on its own commit (its own PR if A-04-07 is open on the same file), never worked around in the client. One slice in two parts, above the ~4,000-line budget by the owner's choice (eight A-04 slices kept, OD-157); part 1 ends at a checkpoint the owner checks before part 2 starts.

## Goal
The owner sets the branch zone, rooms and appointment types, and each doctor's week with its exceptions; a doctor sets their own week and leave; overlaps are refused with the other branch named and affected bookings are counted before saving; exactly as the approved drawings show.

## Plan
### Part 0 — shared ground (first commits, ~250 lines)
- **Room for the new routes:** `packages/web-shell/src/router.tsx` (389 lines) and `branches/branches-page.tsx` (387 lines) are near the 400-line lint limit; move the clinic settings routes into `router-clinic.tsx` and the branch card body into `branch-card.tsx` before adding anything (no behaviour change; the A-01 and A-02 page tests stay green).
- **«إعدادات المواعيد»:** `/settings/scheduling/{hours,exceptions,types,rooms}` as tabs (Tabs from `@shifa/ui`), each shown by its key (`schedules.manage` for hours and exceptions, `scheduling.setup.manage` for types and rooms; support: read); a doctor with only `schedules.manage_own` gets «أوقات عملي» and «إجازاتي» where the drawings put them (paths named at the contract check). Wired through `pages` in `apps/clinic-web/src/main.tsx` like `patientFields`.
- **Data layer:** a `scheduling/` folder in `packages/web-shell/src` with one query module per screen on `@shifa/api-client-ts` (typed by `@shifa/contracts`), the shared `stale` / `offline` / `validation_failed` handling and the «مواعيد تحتاج نقلاً» link Callout used after every write that answers `movedToNeedsMoving` or `returnedFromNeedsMoving`.

### Part 1 — hours and exceptions (checkpoint 1, ~3,000 lines)
1. **Contract check** — every row of `A04Hours` and `A04Exceptions` (with the "Changes forced in A-04-03 / A-04-05" notes) against the built routes: `GET /scheduling/schedules`, `GET|PUT /scheduling/schedules/:id`, `POST …/:id/preview`, `DELETE …/:id/pending`, `GET /scheduling/shifts`, `GET|POST /scheduling/exceptions`, `POST /scheduling/exceptions/preview`, `PATCH|DELETE /scheduling/exceptions/:id`. One contract test per row in the web-shell suite against the contract schemas; the e2e journeys prove them against the real backend.
2. **Web, «أوقات العمل» / «أوقات عملي»** (`A04Hours`, 16 states): the doctor list (`set` / `unset` / `scheduled`, days and weekly hours, `noDoctors` with the link to «الفريق»); the week editor on A-04-06's WeekStrip and shift rows: several shifts a day, slot or queue mode, step (5–30), capacity, `overbookLimit`; «الحالي / من 2/1» (scheduled change, with its cancel) and «المعتاد / رمضان» (temporary week with `effectiveUntil`); «الأسبوع في لمحة» with the other branches' hatched lanes (`otherBranches[]`); templates and copy a day, «نسخ أسبوع طبيب آخر» (client only, criteria 21–22); client checks first for `overlap_same_day`, `end_before_start`, `after_midnight`, `shorter_than_step`, `capacity_range`, then the server's 400 on the shift's line; `shift_overlap` as the Callout naming the other branch and its times with the shift in red; the preview dialog (`affectedCount`, `firstDates[]`; 0 → save without a dialog); saved with `movedToNeedsMoving`; `stale`, `offline`, the support read-only state. «أوقات عملي» is the same editor on the doctor's own `memberId`.
3. **Web, «الإجازات والاستثناءات» / «إجازاتي»** (`A04Exceptions`, 15 states): upcoming and past lists (pages of 50), kind and doctor filters, `inactive` extra shifts, «موعدان تحتاج نقلاً» per item, removed items; the forms for leave (whole days or part of a day, reason keys), extra shift (mode, step or capacity; the «يوم إجازة» warning), closure (reason keys, «أخرى» with text ≤ 80) and «غياب طارئ اليوم» (criterion 27); the official holidays list (a static list per country in the web app, Islamic dates marked estimated, criterion 26); the impact preview («الأثر على المواعيد», ≤ 20 rows: time or queue number, patient display name, type); `exception_overlap`, `exception_past`, `forbidden` (a closure without `schedules.manage`), `stale`, remove with `returnedFromNeedsMoving`. «إجازاتي» shows own leave and extra shifts and the branch's closures read-only.
4. **End-to-end** (Playwright, real backend): the owner sets Dr. Samer's week in two modes (a slot morning, a queue evening), sees the preview count after a booking exists, and books into the new week through the API (the spec's first story); a doctor with only `schedules.manage_own` sets their own week, sees the other branch named on `shift_overlap`, and is refused a closure. Screenshots of every state, light and dark, desktop, tablet and phone, compared with the drawings; axe on each screen.

**Checkpoint 1:** the owner compares the hours and exceptions screens with their drawings (screenshots in the slice's evidence) before part 2.

### Part 2 — types, rooms and the zone (checkpoint 2, ~1,650 lines)
1. **Contract check** — every row of `A04Types`, `A04Rooms` and `A04BranchZone`: `GET|POST /scheduling/appointment-types`, `POST …/starter`, `PATCH …/:id`, `POST …/:id/{preview,archive,restore}`, `GET|POST /scheduling/rooms`, `PATCH /scheduling/rooms/:id`, `PUT /scheduling/rooms/order`, `GET …/:id/archive-preview`, `POST …/:id/{archive,restore}`, `GET /branches` (`timeZone`, `updatedAt`), `POST /branches/:id/time-zone-preview`, `PATCH /branches/:id`.
2. **Web, «أنواع المواعيد»** (`A04Types`, 12 states): the cards drawn as calendar blocks (criterion 28) with A-04-06's SwatchPicker for the colour, duration and buffer, doctors (null = all) and rooms with their branch; `usedCount` / `lastUsedAt`; active and archived counts; starter sets for a clinic with none (`types_exist`); `name_taken` on the name field; the limits-removed warning from the preview (`byDoctor[]`, `byRoom[]`); edit with `futureCount` («تبقى بمدتها»); archive and restore; `stale`, support read-only.
3. **Web, «الغرف والكراسي»** (`A04Rooms`, 12 states): the list per branch (`countsByBranch[]`, another branch the owner manages), kind, order with arrows (in the form on a phone; `order_changed` → reload), `typeNames[]`, `todayCount`; add, rename (`futureCount`), `name_taken`; archive with its preview dialog (`futureCount`, `typeNames[]`) and `movedToNeedsMoving`; restore; support read-only.
4. **Web, the branch zone** (`A04BranchZone`, 8 states): «المنطقة الزمنية» and «الساعة الآن» on each branch card (the client's clock in that zone); the zone field in the branch dialog: a short list first, every `Intl.supportedValuesOf('timeZone')` zone by search with Arabic city labels (criterion 30), `same`; the impact preview (`offsetDiffers`, `futureCount`, `outsideHoursCount`; the info note when the offset never differs); save with `expectedUpdatedAt`, `stale`, `validation_failed` (`time_zone`).
5. **End-to-end**: the owner adds a room and a type limited to it, archives the room and sees the type's room named in the dialog. Screenshots and axe as in part 1.

### Not in this slice
- **Flutter** — none.
- **The e2e seed's synthetic week** belongs to A-04-07 (A-04-05 note 15). This slice's journeys create the doctor members they need through the team API in their own set-up, so it does not wait for A-04-07; whichever of the two merges second reuses the other's helper instead of keeping two.
- **The other branch's name shown to a one-branch receptionist** (backlog, A-04-03 security review L4): built as drawn; only the owner's answer changes it.

Tests written first (locked, committed on their own before the code, as the backlog's A-03-10 and A-04-04 items ask):
- the three journeys above (criteria 1–7, 21, 26, 27);
- a form test per contract error: `shift_overlap`, each `validation_failed` reason of a shift, `effective_date`, `exception_overlap`, `exception_past`, `forbidden`, `name_taken` (type and room), `types_exist`, `order_changed`, `already_archived` / `not_archived`, `time_zone`, `stale` and offline on every write;
- list states from the contract rows: empty, not set, scheduled, temporary, own, past, removed, archived shown, support read-only;
- client-only rules: templates and copy a day, the holiday list's estimated dates, the zone search with Arabic labels.

Estimated hand-written lines: ~4,900 (part 0 ~250; part 1 ~3,000: hours ~1,650, exceptions ~1,000, tests and journeys ~350 beyond the shared set-up; part 2 ~1,650: types ~650, rooms ~450, zone ~200, tests and journey ~350). Above the budget by the owner's choice (OD-157).

## From A-04-01 (design slice, owner 2026-11-30)
- **Screens and states to build** (drawings on the "Proposals" page, rows in the [screen contract](../specs/scheduling/A-04-screen-contract.md)): `A04Hours` (16 states, with «أوقات عملي»), `A04Exceptions` (15, with «إجازاتي»), `A04Types` (12), `A04Rooms` (12), `A04BranchZone` (8), and the «إعدادات المواعيد» tabs.
- **Spec criteria added:** 21–30 on the screens: templates and copy a day, the temporary week, capacity and hours, the preview dialogs, the holiday list (static, estimated Islamic dates), «غياب طارئ اليوم», the type cards as calendar blocks, starter sets, the zone list from `Intl.supportedValuesOf('timeZone')` with Arabic labels.
- Re-estimated (2026-11-30): ~4,900 lines (+~1,000: tabs and own pages ~180, week editor aids ~300, exception extras ~230, types and rooms extras ~200, zone ~90); checkpoints: hours and exceptions, then types, rooms and zone.

## Plan refinement (2026-12-01)
- Every route the contract names for these screens is built (31 routes across `scheduling` and `branches`), and the fields checked so far are in `@shifa/contracts` (`weeklyMinutes`, `pendingFrom`, `otherBranches`, `temporary`, `overbookLimit`, `inactive`, `reasonKey`, `createdByName`, `usedCount`, `lastUsedAt`, `futureCount`, `todayCount`, `countsByBranch`, `roomBranchIds`, `typeNames`, `affectedCount`, `firstDates`, `byDoctor`, `offsetDiffers`, `outsideHoursCount`, `movedToNeedsMoving`, `returnedFromNeedsMoving`, the branch's `timeZone` and `updatedAt`). The full row-by-row check is part 1 and part 2 step 1.
- Part 0 added: two files near the lint limit are split first; the tabs, own pages and data layer are shared by both parts.
- The journeys no longer wait for A-04-07's seed.

## Stopped at
Not started.

## Evidence
- Contract check: —
- Journeys and page tests: —
- Screenshots compared with the drawings: —
- Reviewer findings: —

## Notes for the next session
- After this slice A-04 is complete; the owner's acceptance compares every screen with its drawing.
