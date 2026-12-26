# A-04-06 Components for scheduling

Status: Done (#215, 2026-11-30) · Tier: T1 · Branch: `feat/A-04-06-components` (built in a cloud session on its assigned branch, `claude/build-slice-a-04-06-docs-aoum28`, `docs/process/cloud-sessions.md` §4)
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
Done. Merged as #215 (2026-11-30). After the owner started it the same day:
- The Shifa Design System synced (version `1796068858-6749`, `lastChange.via` `main@d570f71`): the four components with README and preview, the bundle, types, the RecordList README and the booking palette tokens of A-04-02.
- "Shifa Components" got a sheet and a playground for CalendarGrid, SlotPicker, SwatchPicker and WeekStrip in a new «Scheduling» group (`canvas/sheets-a04.ts`, `data-a04.ts`, `playground-a04.ts`; 54 boards, 698 combinations, 0 problems in `check.ts`), and the system copy refreshed (canvas version `1796070905-f4a9`). The month view is on the CalendarGrid sheet only: `view` is the board's own tweak.
- The four proposal sheets (`A04Sheet…`) on "Shifa Screens · Clinic web" are retitled superseded. The drawn sources (`A04CalendarGrid`, `A04SlotPicker`, `A04SwatchPicker`, `A04WeekStrip`) stay there while the A-04 screens import them; A-04-07 and A-04-08 build the screens on the real components.

## Built
- `src/calendar-grid/` (`calendar-grid.tsx` the root, time view and arrow keys; `calendar-column.tsx` bands, shades, blocks and queues; `calendar-month.tsx`; `types.ts`; `words.ts`; `story-data.ts` for the stories), `src/slot-picker/` (with `words.ts`), `src/swatch-picker/`, `src/week-strip/` (with `words.ts`); exported from `src/index.ts`.
- `src/lib/booking-hues.ts`: the eight booking colours (`BOOKING_HUES`), their classes from the `--shifa-color-booking-*` tokens of A-04-02, and their Arabic and English names (spec gap 32); shared by CalendarGrid and SwatchPicker.
- `src/time-input/slots.ts` exports its parts of the day (`GROUPS`, `NAMES`), which SlotPicker groups by.
- `src/styles/variants.css`: `@swatch-row` (400 px) and `@week-strip-wide` (480 px) container breakpoints; `content-sub` and `content-mark` utilities (difference 2).
- RecordList change: the code type already took every Badge tone; the design system's `RecordListItem` tone (`index-a03.d.ts`) now takes the visit-queue tones; `record-list.queue-tone.test.tsx` proves the row badges paint in the locked queue colours.
- Design system: `compound-a04.tsx` (callbacks become local state on a board), types in `index-a04.d.ts` (appended by `bundle.ts`; the joined `index.d.ts` passes `tsc --strict`), README and preview per component (group «Scheduling»), entries in `BUNDLE_COMPONENTS` and `bundle-entry.tsx`.

## Differences from the drawings (explained)
1. **A block's lines follow its drawn height, not its minutes**: the sheet's 45 and 60 minutes at 64 px an hour become 48 and 64 px, so a compact hour shows two lines. A one-line block shows its time and name, and its «إضافي» pill and check at the line's end; its type is not drawn. Its full name («10:15 name، type، حجز إضافي، مؤكد») is the link's or button's.
2. **A block's type and «إضافي» are drawn from data attributes, not text** (`before:content-sub`, `before:content-mark`), and «إضافي» is also kept as hidden text. axe's label-in-name rule (WCAG 2.5.3) wants the words seen to run in the order of the name, and its icon-ligature check drops connected Arabic words at random (it compares a word's width with its letters' widths), so any third text node could fall out of order. Only the time and the name are text; they always start the name.
3. **A queue block is a group named by its count with a button laid over it**, not one link: its numbers and names cannot be part of a name «دور 17:00 إلى 21:00: 12 من 30».
4. **Every block is at least 24 px tall** (axe target-size): a 15-minute block is 16 px at 64 px an hour.
5. **Month cells have no name of their own by default** (`ariaLabel` per day when the screen wants one); their visible number, count and marks are their name.
6. **WeekStrip's first and last hour ticks sit inside the axis** (the sheet centred all; «24» then left the strip and axe could not read its contrast).
7. **SlotPicker's times are written left to right inside each radio**, not on it: a `dir="ltr"` radio turned UI SDK's arrows round in Arabic.
8. **The matrix stories hold two columns** (the cells are ~570 px); the sheet's three-doctor day and five-day week are `DayWide` and `WeekWide` at full width. A column cut by the scroll trips axe's ligature check (difference 2).

## Locked test changes (OD-148)
Written first and locked: `swatch-picker.test.tsx` (9 cases × 2 directions), `week-strip.test.tsx` (8 × 2), `slot-picker.test.tsx` (9 × 2), `calendar-grid.test.tsx` (14 × 2 time view, 3 × 2 month), `record-list.queue-tone.test.tsx` (1 × 2). All failed first on the missing modules (the queue-tone test passed at once: the code type already allowed the tones; the change is the design-system type). Changed after locking, each the smallest change, no assertion removed or loosened:
1. `swatch-picker.test.tsx`: a swatch is found by its colour's name with `exact: false` (Vitest matches role names exactly; a used colour's name goes on with its count, which the naming test asserts in full).
2. `swatch-picker.test.tsx` («with nothing chosen») and `calendar-grid.test.tsx` (month «one Tab stop»): the test before tabs out of the page, so a Tab would start outside the document. First changed to read the stop's `tabindex`; the reviewer (B2) found that reason outside OD-148, so the real Tab press is back, from a button rendered before the component (a fixed starting point), and the focus ring is checked after it as before.
3. `slot-picker.test.tsx`: «written left to right» is asserted on the span inside the radio (`[dir="ltr"]`), not on the radio or an ancestor (difference 7).
4. `calendar-grid.test.tsx` and `swatch-picker.test.tsx`: type-only fixes for `tsc` (`noUncheckedIndexedAccess`) and lint (`must()` instead of non-null assertions; the month's `cell()` through the same `one()` helper to stay under 400 lines).
The locked tests were committed with the code in one commit, so these changes cannot be diffed against a locked commit (review B2; the backlog item from A-03-10 applies).

## Evidence
- `pnpm verify`: all green (2026-11-30, before the review fixes, and again on the final tree).
- `node scripts/verify.mjs full --part ui`: all green after the review fixes — ui-browser, ui-storybook (every story with axe), ui-storybook-build, ui-screenshots (403 stories against the baselines in the pinned Docker image).
- Screenshots compared with the sheets: 46 new baselines (`components-{calendargrid,slotpicker,swatchpicker,weekstrip}--*.png`, `components-recordlist--appointment-statuses.png`), each looked at against `A04SheetCalendarGrid`, `A04SheetSlotPicker`, `A04SheetSwatchPicker` and `A04SheetWeekStrip`: same structure, tokens and states, RTL and LTR, light and dark, both densities; differences 1–8 above. `--update` also rewrote existing baselines with no visible change; they were restored, and the compare pass is green with them.
- `pnpm design-system:build` writes the four components with README and preview; the joined `components/index.d.ts` passes `tsc --strict`.
- Reviewer (2026-11-30), fixed or answered, with regression tests in `calendar-grid.review.test.tsx`:
  - B1 blocks crushed their lines in compact: a block's lines now follow its drawn height (one line under 48 px, two under 64, three from 64; a compact hour shows two), every line keeps its height (`*:shrink-0`) and the block clips whole lines; queue blocks too.
  - B2 a locked-test change for test order: the real Tab press restored from a fixed starting button (above).
  - N1 WeekStrip cuts segments to its axis (their words keep their own times) and guards `to === from`; N5 the month's today is `aria-current="date"`, not selected; N6 SlotPicker guards capacity 0 and hides «الرقم التالي» without a number; N7 SlotPicker's outer group is named only while loading or empty; N8 a RecordList story with the queue tones (`AppointmentStatuses`) and its README line; N9 the legend shows «بالوقت» and «بأرقام الدور» always, as drawn (wording fixed).
  - N2, N3, N4 to `docs/backlog.md` (hours outside the grid, bands with leave removed by the API, the pressed time).

## Notes for the next session
- The booking palette's colours become design tokens through the tokens pipeline (0.4-01), never literals.
