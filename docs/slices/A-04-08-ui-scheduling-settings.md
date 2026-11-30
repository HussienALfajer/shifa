# A-04-08 UI code 3, settings: hours, exceptions, types, rooms and the branch time zone

Status: Planned · Tier: T1 · Branch: `feat/A-04-08-ui-scheduling-settings`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) screens «أوقات العمل» / «أوقات عملي», «الإجازات والاستثناءات», «أنواع المواعيد», «الغرف والكراسي» and the branch form's zone; criteria 1–7 as seen on screen · Requirements: SCH-01, SCH-02, SCH-05, SCH-06, SCH-09, PLT-04 · Decisions: ADR-0046, ADR-0047, OD-151, OD-153, OD-154

After every API slice and A-04-06. It touches settings pages only, so it may run beside A-04-07 in its own worktree (no schema or API contract change; a contract mismatch found here is fixed in the API on its own PR first).

## Goal
The owner sets the branch zone, rooms and appointment types, and each doctor's week with its exceptions; a doctor sets their own; overlaps are refused with the other branch named and affected bookings are counted before saving; exactly as the approved drawings show.

## Plan
1. **Contract check** — every row of `A04Hours`, `A04Exceptions`, `A04Types`, `A04Rooms` and `A04BranchZone` against the built API; mismatches fixed in the API.
2. **Web**: the hours editor (A-04-06 shift rows; mode, step or capacity; effective date; `shift_overlap`; the preview count of affected bookings), «أوقات عملي» for a doctor; exceptions list and form (leave, extra shift, closure; preview count; remove); types (EditableList or DataTable as drawn, swatch picker, doctors and rooms) and rooms (kind, order, archive and restore); the zone field in the branch form. Every state of the drawings.
3. **Flutter** — none.
4. **End-to-end** (real backend): the owner sets Dr. Samer's week in two modes and books into it (the spec's first story); a closure is refused for a doctor without `schedules.manage`. Screenshots compared with the drawings; axe.

Tests written first: the two journeys; a form test per contract error; list states.
Estimated hand-written lines: ~4,900 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (hours ~1,300, exceptions ~800, types and rooms ~900, zone ~100, journeys and tests ~800); re-estimated at A-04-01 checkpoint 3.

## From A-04-01 (design slice, owner 2026-11-30)
- **Screens and states to build** (drawings on the "Proposals" page, rows in the [screen contract](../specs/scheduling/A-04-screen-contract.md)): `A04Hours` (16 states, with «أوقات عملي»), `A04Exceptions` (15, with «إجازاتي»), `A04Types` (12), `A04Rooms` (12), `A04BranchZone` (8), and the «إعدادات المواعيد» tabs.
- **Spec criteria added:** 21–30 on the screens: templates and copy a day, the temporary week, capacity and hours, the preview dialogs, the holiday list (static, estimated Islamic dates), «غياب طارئ اليوم», the type cards as calendar blocks, starter sets, the zone list from `Intl.supportedValuesOf('timeZone')` with Arabic labels.
- Re-estimated (2026-11-30): ~4,900 lines (+~1,000: tabs and own pages ~180, week editor aids ~300, exception extras ~230, types and rooms extras ~200, zone ~90); checkpoints: hours and exceptions, then types, rooms and zone.

## Stopped at
Not started.

## Evidence
- Contract check: —
- Journeys and page tests: —
- Screenshots compared with the drawings: —
- Reviewer findings: —

## Notes for the next session
- After this slice A-04 is complete; the owner's acceptance compares every screen with its drawing.
