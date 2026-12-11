# A-06-09 Components approved at A-06-01

Status: Planned · Tier: T1 · Branch: `feat/A-06-09-components`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), the components approved at A-06-01 (candidates: money amount with equivalents, tender row with note buttons, rate tile, blind count grid, receipt and Z report layouts on the A-05 print frame, cash movement row) · Requirements: —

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
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
