# A-05-10 Components for the reception day

Status: Done (#228, 2026-12-01) · Tier: T1 · Branch: `feat/A-05-10-components`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) (the components its screens need) · Decisions: ADR-0039, ADR-0040, ADR-0046, ADR-0047, ADR-0048

On the A-04-06 model: the components the owner approves at [A-05-01](A-05-01-design-and-screen-contract.md), built in one PR in its own worktree beside the API slices once A-05-01 is merged (only `packages/ui` and the design system). The list and the estimate are fixed at A-05-01 checkpoint 3.

## Goal
Every component approved at A-05-01 exists in `packages/ui`, tested, synced to the Shifa Design System and drawn on "Shifa Components", so A-05-11 to A-05-16 only assemble screens.

## Plan
Each with `/ui-component`, from its approved sheet ("Shifa Screens · Clinic web", page "Proposals"); candidates until A-05-01 decides: doctor queue card, queue row marks (emergency, «فوق السعة», late, no-show count), TV number tile and call flash, offline banner, sync result list, pairing code input and display. Every one RTL and LTR, light and dark, both densities, axe, stories, screenshot baselines, bundle entry with README; then the design system sync and a sheet per component on "Shifa Components" (ADR-0048).

Tests written first: component tests from each sheet's states (keyboard and screen reader behaviour included).
Estimated hand-written lines: ~2,200; fixed at A-05-01 checkpoint 3.

## From A-05-01
Components approved at A-05-01: QueueCard (~900), Ticket (~350 with the print stylesheet), TvColumn (~250), CallFlash (~200), PairingCode (~120), and the QrCode change (a print size in millimetres, ~60). Sheets: `A05SheetQueueCard`, `A05SheetTicket`, `A05SheetTv`.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~1,880 + sheets and sync ~400 = **~2,300**.

## Stopped at
Built and verified; PR open. Left after the merge: the design-system sync (the owner starts it, `docs/process/ui-screenshots.md`), then a sheet per component on "Shifa Components" (ADR-0048) and the three proposal sheets (`A05SheetQueueCard`, `A05SheetTicket`, `A05SheetTv`) retitled superseded.

## Built
- `src/queue-card/`: `queue-card.tsx` (the card: head, card menu with «الغرفة اليوم», delay line, in room, «التالي: N» and «إعادة نداء», sections, footer), `queue-rows.tsx` (a waiting row with its marks, expected time and menu; a booked row with «حضر» or the undo), `types.ts` (`QueueMark` as typed kinds: urgent with a reason, walk-in, over capacity, late, no-shows with a count, pending sync, long wait, no-show with its automatic time), `words.ts` (Arabic and English). The card only reports: `onNext`, `onRecall`, `onEditDelay`, `onArrive`, `onUndoNoShow`, `onRowAction`, `onCardAction`, `onRoomChange`. Improvements 1 (the number on «التالي»), 4 (walk-in for this doctor in the card menu), 5 (long-wait mark from `waitedMinutes` ≥ 45), 6 (`recallCount`), 7 (`shortcut` announced with `aria-keyshortcuts`; the F1–F4 keys themselves are the board's, A-05-11) and 11 (the «بانتظار المزامنة» mark).
- `src/ticket/`: `Ticket` (80 and 58 mm at true scale in millimetres, `normal`, `provisional`, `copy`; one image named by what it says; always Arabic, ink on white) and `ticketPrintCss(width)` (the print page's `@page` rule and the print reset).
- `src/tv-column/`, `src/call-flash/`, `src/pairing-code/`, `src/lib/tv-dark.tsx` (the dark scope every TV component carries, `display: contents`).
- `src/qr-code/`: `printSize` in millimetres (component change 1).
- `src/styles/variants.css`: the TV unit (`tv`, `tv-720`, `tv-text-*`, `tv-p-*`, `tv-gap-*`, `tv-w-*`, `tv-h-*`, `tv-rounded-*`, `tv-bottom-*`, `tv-frame-*`): every TV size is a count of `space-1 × --tv-scale`, as the sheet's `--tvu`; and the call's `animate-call-pulse`.
- Tokens: `font.family.vazirmatn` and `text.family.print` (`font-print`), the ticket's family (ADR-0034).
- Design system: the five components in `BUNDLE_COMPONENTS` and `bundle-entry.tsx` (no compound needed: every callback is optional), README and preview each (group «Reception»), types in `index-a05.d.ts`, `printSize` on QrCode's types.

## Differences from the drawings (explained)
1. **Vazirmatn is named, not shipped**: the ticket uses the new `font-print` family (`'Vazirmatn', 'Shifa Sans Arabic', …`); the font files are loaded by the ticket print page in A-05-12 (`@fontsource/vazirmatn`, ADR-0034), so Storybook and the screenshots show the ticket in Shifa Sans Arabic.
2. **The undo button says «تراجع» («Undo no-show»)** instead of the sheet's «تراجع: حضر» («Undo: arrived»): the visible words must start the button's name, «تراجع عن «لم يحضر»: name» (label in name, WCAG 2.5.3; review N1).
3. **The TV QR stays 150 px** (the sheet zooms it 1.4 × the TV scale); the pairing screen in A-05-12 may size it.
4. **TV components render one copy in Storybook** (CallFlash, PairingCode `matrix: false`): they are always dark and screen-sized; both directions are covered by their tests. QueueCard and TvColumn stories turn off axe's `landmark-unique`, as Accordion does: the matrix repeats the same named region eight times.
5. **The waiting rows' «~10:45»** is set left to right inside the Arabic line, so the tilde stays before the time (the sheet's text showed it after).

## Locked test changes
- `queue-card.test.tsx`: the «التالي» button is found by `[data-queue-next]` instead of `[data-slot="queue-next"]` (three lines). UI SDK writes `data-slot` on every button it renders (`patterns.md`), so no correct implementation could carry that marker; the assertions are unchanged.
- `ticket.test.tsx` (review B1): `ticketPrintCss(80)` asserted the text `@page { size: 80mm auto; … }`, which is invalid CSS that Chrome drops (the roll then prints on the default paper). The test now loads the rule in the browser and asserts the `size` Chrome keeps (`80mm 150mm`) and the zero margin; `ticketPrintCss` takes the ticket's length (`ticketHeightMm`). Stricter than before.
- `tv-column.test.tsx` (review N9): the doctor «د. باسل» was typed in; it now comes from `DOCTORS` in `test/fixtures.ts` (`.claude/rules/ui.md`). Assertions unchanged.
- Added `call-flash.review.test.tsx` (review B2): a call shown on mount under React's StrictMode ends and is reported once.

## Evidence
- New component tests (Chromium, both directions): `pnpm --filter @shifa/ui exec vitest run --project browser src/queue-card src/ticket src/tv-column src/call-flash src/pairing-code src/qr-code`: 111 passed. Red first: 77 of 94 failed on the stubs (the 17 passing were axe and "draws nothing" cases on empty output).
- `pnpm verify` (Windows, Docker running, 2026-12-01): every step green but `e2e`, where `clinic-web-a04-settings.spec.ts` (2) fails axe colour contrast on a primary button label of `a04-leave-own`; the same test fails the same way on `main` (`e1835e6`) on this machine, and this slice changes no button or A-04 screen. CI's `verify (full)` decides.
- `node scripts/verify.mjs full --part ui`: `ui-browser` 1565 passed (2 expected fail), `ui-screenshots` 450 passed, Storybook build green; `ui-storybook` one failure, `Menu › Sheet` (the popup not found in time), which passes alone (8 of 8) and is not touched here.
- Screenshots compared with the sheets: 42 new baselines (`components-{queuecard,ticket,tvcolumn,callflash,pairingcode}--*.png`), each looked at against `A05SheetQueueCard`, `A05SheetTicket` and `A05SheetTv`: same structure, tokens and states, RTL and LTR, light and dark, both densities; differences 1–5 above. `--update` also rewrote 99 existing baselines with no visible change; they were restored and the compare pass is green with them.
- Reviewer (2026-12-01): B1 (`@page size: 80mm auto` is invalid, Chrome drops it) and B2 (CallFlash's timer lost under StrictMode) fixed with tests (locked test changes above). N1 undo label, N3 the pulse fades the frame only, N4 booked pills name their number and time, N5 Western digits in Ticket and QueueCard, N6 «نسخة» in the ticket's name, N7 README token name, N8 `headingLevel`, N9 fixture name: fixed. N2 (an ended card with someone in the room) to `docs/backlog.md` and A-05-11.
