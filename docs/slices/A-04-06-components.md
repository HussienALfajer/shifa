# A-04-06 Components for scheduling

Status: Planned · Tier: T1 · Branch: `feat/A-04-06-components`
Spec: [A-04](../specs/scheduling/A-04-appointments.md) (the components its screens need) · Decisions: ADR-0039, ADR-0040, ADR-0046, ADR-0047, ADR-0048

On the A-03-12 model: the components the owner approves at [A-04-01](A-04-01-design-and-screen-contract.md) are built ahead of the UI code slices, in one PR. It touches only `packages/ui` and the design system, no schema and no API contract, so it may run in its own worktree beside the API slices once A-04-01 is merged. The list and the estimate are fixed at A-04-01 checkpoint 3.

## Goal
Every component and component change the owner approves at A-04-01 exists in `packages/ui`, tested as every component is, synced to the Shifa Design System and drawn on "Shifa Components", so A-04-07 and A-04-08 only assemble screens.

## Plan
Each with `/ui-component`, from its approved sheet on "Shifa Screens · Clinic web", page "Proposals". Candidates until A-04-01 decides:
1. **Calendar grid** — time rows at the branch step, columns per doctor (day) or per day (week), shaded leave and closures, a now line, RTL column order, keyboard between blocks; loading and empty.
2. **Appointment block** — type colour from the booking palette tokens, name, type, time, «إضافي», status (confirmed, cancelled), compact when short; a queue-shift block «13 من 30» with its numbers.
3. **Weekly shift row** — weekday, start and end (Time Input), mode (Segmented Control), step or capacity; add, remove, overlap error.
4. **Booking palette swatch picker** — the fixed colours as tokens, chosen state, accessible names.

For each: RTL and LTR, light and dark, both densities, axe, stories, screenshots (baselines), the bundle entry with its README and preview; then the design system sync (`pnpm design-system:build` and the publish in `docs/process/ui-screenshots.md`, started by the owner) and a sheet per component on "Shifa Components" (ADR-0048). The proposal sheets are marked superseded.

Tests written first: component tests from each sheet's states (keyboard and screen reader behaviour included).
Estimated hand-written lines: ~2,200 (re-estimated at A-04-01 checkpoint 3; see «From A-04-01»). Earlier estimate: (calendar grid ~700, blocks ~450, shift row ~400, swatch picker ~250); fixed at A-04-01 checkpoint 3.

## From A-04-01 (design slice, owner 2026-11-30)
- **Approved components, each from its sheet on the "Proposals" page:** CalendarGrid (`A04SheetCalendarGrid`: day and week time grid, doctor or room columns, month mode with `onPickDay`, working bands as links, blocks in the booking palette, the queue block, leave and closure shades, the now line), SlotPicker (`A04SheetSlotPicker`: slots, groups, taken and gone, queue shifts, `earliest`), SwatchPicker (`A04SheetSwatchPicker`), WeekStrip (`A04SheetWeekStrip`). The weekly shift row is not a component (TimeInput, SegmentedControl, NumberInput in a layout).
- **Component change:** RecordList's badge tone type accepts the visit-queue tones (the bundle already renders them).
- **Needs from A-04-02:** the booking tokens in `packages/tokens`.
- Re-estimated (2026-11-30): ~2,200 lines (CalendarGrid ~900, SlotPicker ~450, SwatchPicker ~250, WeekStrip ~300, the RecordList tone change ~50, sync and sheets ~250).

## Stopped at
Not started.

## Evidence
- `verify` and `verify full --part ui`: —
- Screenshots compared with the sheets: —
- Reviewer findings: —

## Notes for the next session
- The booking palette's colours become design tokens through the tokens pipeline (0.4-01), never literals.
