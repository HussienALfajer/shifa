# A-07-10 Components approved at A-07-01

Status: Done (#298, 2026-12-23) · Tier: T1 · Branch: `claude/project-thread-n7dtek` (the cloud session's branch)
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), section "Screens" (Component), criterion 59 · Contract: [A-07-screen-contract](../specs/clinical/A-07-screen-contract.md), "Component sheets" and "Upload sheet" · Requirements: CLN-06, CLN-32 · Decisions: ADR-0039, ADR-0040, ADR-0041, ADR-0046, ADR-0048, OD-20, OD-40, OD-214

## Goal
The seven components drawn and approved at A-07-01 exist in `@shifa/ui` with every drawn state and are synced to the design system, so the UI code slices A-07-11 to A-07-15 use them as they are (criterion 59): first **DecimalField** (OD-214), which also replaces `NumberInput` for the percentages and cash units of «إعدادات الفوترة» and «عمولة الأطباء»; then **GroupedPicker**, **AlertChip**, **VitalTile** with its sparkline, **NoteSection** with phrase chips, **UploadRow** and **AttachmentThumb**.

## Plan
1. Contracts — none. Props follow the contract's component rows; the components hold no API types (the screens map `AlertChip`, `VitalsSet`, `Section` and `AttachmentSummary` to props), so `@shifa/contracts` stays out of `packages/ui`.
2. Database — none.
3. API — none.
4. Web — each component with `/ui-component` from its approved sheet, in three checkpoints (below). For each: RTL and LTR, both densities, light and dark, keyboard, axe, stories (one matrix story of the sheet's states plus `storyStates()`), screenshots compared with the sheet in the `ui-storybook` preview, every difference fixed or explained under "Differences from the drawings". Design-system sync last (ADR-0040): `BUNDLE_COMPONENTS`, `bundle-entry.tsx`, types in the design-system `index.d.ts`, README and preview per component (group «Clinical»); the owner starts the sync (`docs/process/ui-screenshots.md`).
5. Flutter — none (the patient app shows none of these in release 1).
6. End-to-end — none (no screen uses them yet); the billing screens that move to DecimalField keep their journeys green.

### Checkpoint 0: the sheets (no code)
The sheets were approved by the owner at A-07-01 (checkpoint 1, 2026-12-16: `A07SheetAlertChip`, `A07SheetDecimal`; checkpoint 2, 2026-12-16: `A07SheetUpload`), on "Shifa Screens · Clinic web", page "Proposals", rows from y 132000. Read the three sheets and their sources in one `read_shared_artifact` call with `files` (the canvas belongs to the owner's second account: every read asks for approval). List each component's props and states from the sheet beside the contract row; a prop the sheet and the contract disagree on goes to the owner before code (ADR-0040 "sheet and owner approval" checkpoint: here a confirmation, not a new drawing).

### Checkpoint 1: DecimalField and the billing fields (~1,250 lines)
- **Pure core** `src/decimal-field/decimal-text.ts`: `normalizeDecimalInput(raw)` (Arabic-Indic and Persian digits to Western, «٫» and «,» to «.», stray grouping commas and spaces removed), `checkDecimal(text, {scale, min, max, allowNegative})` → `ok` or a reason (`scale`, `below_min`, `above_max`, `negative`, `malformed`), bounds compared as decimal strings (no float anywhere), `formatGrouped(text)` for the blurred currency display. Unit tests first, table-driven.
- **Component** `src/decimal-field/decimal-field.tsx`: props from the contract (`value` text, `defaultValue`, `onValueChange(text)`, `scale`, `min`, `max` as text, `unit` or `prefix`, `allowNegative`, `size` `sm|md`, `disabled`, `readOnly`, `label`, `hint`, `error`); built on UI SDK's `input` / text control inside `FieldShell` (no `role="spinbutton"`, no steppers: it is a text field with `inputmode="decimal"`); mid-entry text («64.», «-») kept as typed and reported; an extra decimal place refused with the field's error, never rounded; thousands separators only after blur with a `prefix`; `aria-invalid` and the error tied by `aria-describedby`; Western tabular digits, value isolated left-to-right; `autocomplete` off (OD-67).
- **Tests first** (`decimal-field.gate.test.tsx`, Chromium, both directions): typing, paste of «٣٧٫٩» and «1,250.5», Arabic-Indic keys, the comma, scale refusal, min and max, negative refused and allowed, disabled, read-only, the currency prefix and its blur format, `sm` size, axe. Stories: the sheet's fourteen states.
- **Billing callers** (OD-214): `NumberInput` → `DecimalField` for the unit amounts on `billing/settings/cards.tsx`, the percentages and the close threshold on `billing/settings/side-cards.tsx`, and «النسبة» and lab percentage on `billing/commission/rule-form.tsx`; their drafts already send decimal text (`decimalText`), so the float round trip goes away. `staleHours` (whole hours with steppers) stays a `NumberInput`. The web-shell tests of those forms updated to type text; behaviour otherwise unchanged.
- Show the owner: screenshots of the matrix story against `A07SheetDecimal`, light and dark.

### Checkpoint 2: GroupedPicker, AlertChip, VitalTile (~1,450 lines)
- **GroupedPicker** `src/grouped-picker/`: the dialog listbox of the diagnosis picker; on UI SDK's `listbox` / `combobox` groups and `text-match` (never a hand-rolled `role="listbox"`); props: `groups[]` (`id`, `title`, `options[]` with `id`, `label`, `secondary`, `badges`, `match` ranges, `disabled`), `query`, `onQueryChange`, `onSelect`, `freeText` row (label and `onSelectFreeText`), `loading`, `empty`; matches bold (not colour), Arabic search left to the caller (the API normalises; `foldArabic` for any local filter, OD-40); arrows across groups, Home and End, Enter, Escape; a group title read once. Tests: keyboard across groups, the free-text row last, empty and loading, RTL and LTR, axe.
- **AlertChip** `src/alert-chip/`: `kind`, `severity` (`critical`, `warning`, `info`, `none`), `label`, `detail`, `source` (`self_reported` drawn dashed), optional `onSelect`; icon and word always (never colour alone); `critical` uses the locked `--shifa-color-alert-critical-*` tokens, the only red. **AlertChipList**: orders critical first, shows the first four and «+N» (a button that opens the rest in a popover). Tests: each severity's name and icon, dashed source named in words, ordering and «+N», axe.
- **VitalTile** `src/vital-tile/`: `label`, `value` (decimal text), `unit`, `mark` (`normal`, `high`, `low`, `unclassified`, `not_measured`) as word and arrow, `range` text, `trend` (up to five decimal-text values, oldest first) drawn as an SVG sparkline from tokens with an accessible summary («آخر خمس قراءات: …»); amber by `--shifa-color-alert-warning-*`. Tests: each mark, fewer than two points, not measured, the summary text, axe.
- Show the owner: the three matrix stories against `A07SheetAlertChip` and `A07SheetDecimal`.

### Checkpoint 3: NoteSection, UploadRow, AttachmentThumb, sync, review (~1,300 lines)
- **NoteSection** `src/note-section/`: `title`, `value`, `onValueChange`, `phrases[]` (`id`, `label`, `mine`, `disabled`), `onPhrase`, `copied` (the «من الزيارة السابقة» marker until edited), `readOnly`, `hint`; the textarea is our `Textarea`; phrase chips are a `toolbar` of buttons (roving focus), «عباراتي» marked by an icon and word. Tests: inserting a phrase calls `onPhrase`, a disabled chip, the copied marker, read-only, axe.
- **UploadRow** `src/upload-row/`: `fileName` (isolated, middle-truncated), `size`, `resized`, `pages`, `progress`, `state` (`ready`, `uploading`, `paused`, `queued`, `failed`, `done`, `rejected_size`, `rejected_type`), `onRetry`, `onRemove`, optional `thumbnail`; UI SDK `progress`; state announced through an `aria-live="polite"` region. Tests: every state's word and action, the live region, axe.
- **AttachmentThumb** `src/attachment-thumb/`: `kind` (`image`, `pdf`), `src` (a short-lived link from the screen), `title`, `type`, `date`, `pages`, `addedAfterSigning`, `hidden` (owner view), `selected`, `loading`, `onOpen`; a button with the attachment named; no image cached by the component. Tests: each state, focus and selection, axe.
- **Design system:** the seven in `BUNDLE_COMPONENTS` and `bundle-entry.tsx`, types, README and preview each; `node scripts/verify.mjs full --part ui`, `pnpm --filter @shifa/ui storybook:build`, `pnpm ui:screenshots --update` (Docker; in a sandbox without Docker, CI renders them).
- Reviewer agent; its blocking findings fixed.

Tests written first (red phase of `/build-slice`, then locked): the `decimal-text` unit tables; one gate test per component with a case per sheet state (both directions, axe); the billing forms' tests typing decimal text. Acceptance: criterion 59 (each component with every drawn state in `@shifa/ui`), OD-214 (no float between the field and the request on the billing screens).

Estimated hand-written lines: ~4,000 (budget ~4,000): DecimalField with its core ~900, the billing callers ~350, GroupedPicker ~750, AlertChip and its list ~350, VitalTile ~350, NoteSection ~450, UploadRow ~400, AttachmentThumb ~300, design-system sync ~250; tests and stories included. One slice in three checkpoints, as planned at A-07-01; if checkpoint 2 ends far above its share, NoteSection, UploadRow and AttachmentThumb become A-07-10b (needed only by A-07-11 and A-07-14), the owner asked first.

Runs in its own worktree beside the API slices (A-07-01 merged 2026-12-16, [#289](https://github.com/HussienALfajer/shifa/pull/289)); it touches only `packages/ui` and the three billing files above, none of which the API slices change.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Components approved at A-07-01 (sheets `A07SheetDecimal`, `A07SheetAlertChip`, `A07SheetUpload`): **DecimalField** (OD-214, first: vitals, and it replaces `NumberInput` on «إعدادات الفوترة» and «عمولة الأطباء»), **GroupedPicker**, **AlertChip**, **VitalTile** with its five-value sparkline, **NoteSection** with phrase chips and the copied marker, **UploadRow**, **AttachmentThumb**; props as in the contract's component rows; every drawn state, RTL, axe, stories, screenshots against the sheets, synced to the design system.
- Spec criterion added: 59.
- Used by: DecimalField (A-07-12 vitals, A-07-15 ranges and the expense amount), GroupedPicker (A-07-12 diagnoses), AlertChip (A-07-11, A-07-13), VitalTile (A-07-12, A-07-13, A-07-15 sample tile), NoteSection (A-07-11), UploadRow (A-07-14, A-07-15 expense photo), AttachmentThumb (A-07-13, A-07-14).

## Stopped at
Built and verified; PR open. Left after the merge: the design-system sync (the owner starts it, `docs/process/ui-screenshots.md`), then a sheet per component on "Shifa Components" (ADR-0048) and the three proposal sheets (`A07SheetDecimal`, `A07SheetAlertChip`, `A07SheetUpload`) retitled superseded.

## Built
- `src/decimal-field/`: `decimal-text.ts`, the pure core (`normalizeDecimalInput`, `checkDecimal`, `compareDecimals`, `tidyDecimal`, `acceptedDecimal`, `formatGrouped`; decimal strings throughout, no float), and `DecimalField` (`value` text, `scale`, `min`, `max`, `allowNegative`, `unit` or `prefix`, `size`, read-only and disabled; its own message under the field for a refused number, the caller's `error` first; an amount grouped after blur). `acceptedDecimal` and `checkDecimal` are exported for a form that must know whether it may save.
- `src/grouped-picker/`: `GroupedPicker` on UI SDK's Command with its own filter off (the caller searches): titled groups, matches in bold, code, Latin name, note and badges, a disabled row with its reason, the free-text row last, `loading`, `notice`, `emptyState`.
- `src/alert-chip/`: `AlertChip` and `AlertChipList` (critical first, four shown, «+N» in a popover).
- `src/vital-tile/`: `VitalTile` and `Sparkline`.
- `src/note-section/`: `NoteSection` (phrase chips as a toolbar, the copied strip, signed text). A named group, not a landmark, since one visit holds several.
- `src/upload-row/`: `UploadRow`; `src/attachment-thumb/`: `AttachmentThumb`.
- `src/clinical.ts` holds the seven exports and `index.ts` re-exports it (the 400-line limit). One new icon, `rotate` (Solar `rotate-clockwise`).
- Billing (OD-214): «إعدادات الفوترة» and «عمولة الأطباء» type units and percentages in `DecimalField`; drafts are text, a refused number shows its reason and stops the save. `staleHours` stays a `NumberInput`.
- Design system: the seven in `BUNDLE_COMPONENTS` and `bundle-entry.tsx`, README and preview each (group «Clinical»), types in `index-a07.d.ts`, data-shaped versions in `compound-a07.tsx`.

## Differences from the drawings (explained)
1. **Escape in GroupedPicker** clears the search first, then closes the dialog around it (the command palette's pattern); the sheet says it closes. The dialog itself belongs to the screen (A-07-12).
2. **Critical alerts, allergies and «لم تُسجَّل الحساسية» are never behind «+N»**, even above four, and allergies come first in each severity: they must be seen (spec criterion 15). A long name wraps instead of being cut. «شديدة» is added by the component to a critical allergy, so the severity is not said by colour alone.
3. **VitalTile** uses `status-warning-*` as the sheet does; the plan said `alert-warning-*`. The sparkline keeps a change under a twentieth of the value a gentle slope; of a pressure it draws the systolic.
4. **UploadRow**: the bar is 8 px and the picture 52 px (the nearest tokens to 6 and 56). The turn button has its own `rotate` icon: `A07Attach` drew the back arrow, which reads as «رجوع». Each part of the file's line is isolated, so «PDF · 3 صفحات» keeps its order in Arabic. Below 384 px «أعد المحاولة» goes under the message. An Arabic file name reads right to left, with its extension whole.
5. **NoteSection**: «عباراتي» has a person icon beside its word.
6. **AttachmentThumb** selected is a 2 px edge in the focus colour with the selection background.
7. **Billing messages**: an out-of-range number keeps the screens' existing sentences; the close threshold has a new one (`closeRangeError`).

## Locked test changes
- `packages/web-shell/test/a06-settings.test.tsx`: the test that sent `0.0000001` is replaced. The field now refuses more than two places, which is the contract's limit, so such a number never reaches the request; the new tests prove the text typed is the text sent and that a refused number saves nothing.
- After the review (B1, B2, N1 to N4 and the critic): cases added to the gate tests of `decimal-field`, `note-section`, `alert-chip`, `upload-row`, `vital-tile` and `grouped-picker`; in `a06-settings.test.tsx` the suggestion for `0.001`-like units is «0.01» alone, since zero is no unit. No case was removed or loosened.

## Evidence
- Gate tests (Chromium, both directions, axe): `pnpm --filter @shifa/ui exec vitest run --project browser` on the seven folders, all passed (176 in the six changed by the review).
- Node tests of `packages/ui`: 466 passed (bundle, public API, stories docs, icons, `decimal-text`).
- Billing forms: `a06-settings` and `a06-commission`, 33 passed.
- `verify`: `pnpm verify` (cloud session, 2026-12-23): every step green but `format`, whose 13 files were then formatted and checked. Stories of the seven and the icons with axe: 52 passed. The `ui` part of `verify full` runs in CI.
- Screenshots: `pnpm ui:screenshots --update` in the pinned image, 546 passed; 47 new baselines, and `foundations-icon--all` for the new icon; looked at against the three sheets. Existing baselines that `--update` rewrote with no visible change were restored.
- Reviewer findings fixed: two blocking, both fixed. B1: a dropped mark («1», space, «250») left a stale caret and gave `1502`. B2: a disabled NoteSection still inserted phrases. N1 (a phrase before the text when nobody was in it), N2 (allergies behind «+N»), N3 (suggestions the field refuses), N4 (a unit of 0), N6 (story text) fixed; N5 is a rule for the caller (below). Critic (screenshots): cut «شديدة», «لا نتيجة» while offline, Arabic file names, the narrow failed row, a phrase chip wider than its section, the lost favourite badge and match, the sparkline's scale: fixed. Not changed, the approved sheets decide: the compact chip shows the name without its kind (backlog), the edge of an abnormal vital, the wording of the messages.

## Notes for the next session
The UI slices import the seven from `@shifa/ui`. A form with a `DecimalField` keeps its draft as text and asks `acceptedDecimal(text, rules)` for what may be sent (`null` when refused). GroupedPicker (A-07-12): set `loading` in the same update as a new query, until `groups` answers it, since Enter picks the first option given; pass `emptyState={null}` while offline. VitalTile (A-07-12): say in `meta` that a pressure's line is the systolic.
