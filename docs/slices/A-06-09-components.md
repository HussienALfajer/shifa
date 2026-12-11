# A-06-09 Components approved at A-06-01

Status: Merged ([#256](https://github.com/HussienALfajer/shifa/pull/256), 2026-12-11) · Tier: T1 · Branch: `claude/project-thread-acmkjz` (the cloud session's branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), the components approved at A-06-01 (RateCard, TenderRow, Receipt, two icons) · Requirements: —

## Goal
The approved billing components exist in `packages/ui` from their sheets and are synced to the design system; beside the API slices once A-06-01 is merged (ADR-0040).

## Plan
1. Contracts — none.
2. Database — none.
3. API — none.
4. Web — `/ui-component` per approved sheet: RTL and LTR, both densities, axe, stories, screenshots; the design-system sync last.
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: component tests and screenshots against the approved sheets; axe.
Estimated hand-written lines: ~1,300 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
The approved components, from their sheets on "Shifa Screens · Clinic web" (page "Proposals"):
1. **RateCard** (sheet `A06SheetRateCard`, source `A06RateCard`): the card and the strip; states fresh, next, old, none, offline, branch rate, convert; ~450 lines.
2. **TenderRow** (sheet `A06SheetTenderRow`, source `A06TenderRow`): states empty, filled, blocked, another rate, transfer; ~180 lines.
3. **Receipt** (sheet `A06SheetReceipt`, source `A06Receipt`): receipt, part payment, refund, invoice A5 and Z report at 58, 80 mm, A5 and A4, copy and offline banners; ~220 lines.
4. **Icon**: Solar Broken `wallet-money` and `banknote` in the curated set; ~20 lines.
The other candidates (money amount with equivalents, blind count grid, cash movement row) were drawn from existing components (DescriptionList-style grids, NumberInput, DataTable) and are not built as components. Estimate lowered to ~1,300 with stories, tests and screenshots.

# A-06-09 Components approved at A-06-01

Status: Merged ([#256](https://github.com/HussienALfajer/shifa/pull/256), 2026-12-11) · Tier: T1 · Branch: `claude/project-thread-acmkjz` (the cloud session's branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), the components approved at A-06-01 (RateCard, TenderRow, Receipt, two icons) · Requirements: —

## Goal
The approved billing components exist in `packages/ui` from their sheets and are synced to the design system; beside the API slices once A-06-01 is merged (ADR-0040).

## Plan
1. Contracts — none.
2. Database — none.
3. API — none.
4. Web — `/ui-component` per approved sheet: RTL and LTR, both densities, axe, stories, screenshots; the design-system sync last.
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: component tests and screenshots against the approved sheets; axe.
Estimated hand-written lines: ~1,300 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
The approved components, from their sheets on "Shifa Screens · Clinic web" (page "Proposals"):
1. **RateCard** (sheet `A06SheetRateCard`, source `A06RateCard`): the card and the strip; states fresh, next, old, none, offline, branch rate, convert; ~450 lines.
2. **TenderRow** (sheet `A06SheetTenderRow`, source `A06TenderRow`): states empty, filled, blocked, another rate, transfer; ~180 lines.
3. **Receipt** (sheet `A06SheetReceipt`, source `A06Receipt`): receipt, part payment, refund, invoice A5 and Z report at 58, 80 mm, A5 and A4, copy and offline banners; ~220 lines.
4. **Icon**: Solar Broken `wallet-money` and `banknote` in the curated set; ~20 lines.
The other candidates (money amount with equivalents, blind count grid, cash movement row) were drawn from existing components (DescriptionList-style grids, NumberInput, DataTable) and are not built as components. Estimate lowered to ~1,300 with stories, tests and screenshots.

## Stopped at
Built and verified; PR open. Left after the merge: the design-system sync (the owner starts it, `docs/process/ui-screenshots.md`), then a sheet per component on "Shifa Components" (ADR-0048) and the three proposal sheets (`A06SheetRateCard`, `A06SheetTenderRow`, `A06SheetReceipt`) retitled superseded.

## Built
- `src/rate-card/`: `RateCard` (`variant` `card` or `strip`; `state` `fresh`, `stale`, `none`, `offline` as a word in a badge and the card's edge; a tile per currency with receive and give, since, a later rate (`next`), «سعر الفرع», struck through when `unusable`; the `notice` in the state's tone; «تحويل سريع» opening the converter, whose `result` the screen computes, so `@shifa/money` stays out of `packages/ui`; `onManage` with «أدخل سعر اليوم» as primary when there is none; the strip's «التفاصيل»). Arabic and English words by direction; tiles stack below 384 px (a container query).
- `src/tender-row/`: `TenderRow` (controlled or not; each note adds, «كاملًا» sets `full`; `equivalent` from the server's preview; `blocked` with its reason; `override` with the rate and a required reason `market`, `agreed`, `other`; `reference` for a transfer or wallet).
- `src/receipt/`: `Receipt` (80 and 58 mm rolls, A5 and A4 at true scale; «نسخة · طُبعت …» and «دون اتصال · سعر آخر مزامنة …» reverse-boxed; `lines` of kinds `row`, `detail`, `section`, `rule`, `note`, `table`, so one component prints the receipt, part payment, refund, deposit, invoice and Z report from the print routes) and `receiptPrintCss(width, heightMm)` (a roll's `@page` size from `ticketHeightMm`, A5 and A4 by name).
- Icons: Solar Broken `banknote` and `wallet-money` in the curated set (`src/icons/sources.ts`, `icons:sync`; web only, since shifa_ui's painters cover the base-widget glyphs only).
- Design system: the three components in `BUNDLE_COMPONENTS` and `bundle-entry.tsx`, README and preview each (group «Billing»), types in `index-a06.d.ts`.

## Differences from the drawings (explained)
1. **Receipt lines are data, not document kinds.** The sheet's source switched on `doc` (receipt, partial, refund, invoice, z) with fixed demo text; the component takes the lines the screen builds from the print route (contract rows «Receipt, part payment, refund», «Invoice A5», «Z report»), so A-06-12 maps fields to lines and nothing is printed that the server did not send.
2. **The Z report and invoice grids are tables** with a caption, column and row headers instead of a CSS grid of spans, so screen readers can read them; the look (ruled cells, bold heads, the bold difference row) is the sheet's. The empty corner above the row headers is a plain cell (axe `empty-table-header`).
3. **The converter's figures come from the screen** (`convert.result`); the sheet drew fixed numbers.
4. **TenderRow's note buttons are named «أضف 10 دولار»**: the name says what a press does and contains the visible «10» (WCAG 2.5.3). «كاملًا 16» keeps its visible text as its name.
6. **`TenderOverrideReason` uses the contract's codes** `market_moved`, `agreed`, `other` (review B3), and a blocked currency with `override` keeps the row open under its reason (criterion 7, gap 14; review N2).
5. **Tests were written beside the code, not before it** (this session built without the red phase); every state of each sheet has a test, and they are not in `.claude/state/locked-tests.txt`.

## Evidence
- Component tests (Chromium, both directions): `pnpm --filter @shifa/ui exec vitest run --project browser src/rate-card src/tender-row src/receipt`: 65 passed; with the story tests (axe, eight combinations each) 102 passed.
- `pnpm --filter @shifa/ui test` (node): 361 passed (bundle, public API, stories docs, icon drift).
- `pnpm verify` (cloud session, Docker available, 2026-12-11): all green (format, lint, scripts-test, drift, typecheck+lint+test, e2e).
- Screenshots: `pnpm ui:screenshots --update` in the pinned image, 490 passed; 37 new baselines (`components-{ratecard,tenderrow,receipt}--*.png`), each looked at against `A06SheetRateCard`, `A06SheetTenderRow` and `A06SheetReceipt`: same structure, tokens and states, RTL and LTR, light and dark, both densities; differences 1–6 above. `--update` also rewrote existing baselines with no visible change; they were restored.
- Screenshots looked at led to two fixes: TenderRow's fields drop the − and + steppers (amounts are typed, NumberInput's rule), and the receipt's number moved to its own `number` prop, set left to right (it read «000185-2026» inside the Arabic title).
- Reviewer (2026-12-11): B1 baselines and B2 slice evidence done; B3 the override reason codes now the contract's `market_moved`, `agreed`, `other`. N1 `receiptPrintCss` needs the height for a roll (`80mm 0mm` printed on Letter), N2 a blocked currency with `override` stays open, N3 `reasonError`, N5 no converter without a rate, N6 compact and transfer tests, N8 the minor-units note: fixed. N4 (per-currency state, the clinic's rate beside «سعر الفرع») and N7 (tests not written first) to `docs/backlog.md`.
