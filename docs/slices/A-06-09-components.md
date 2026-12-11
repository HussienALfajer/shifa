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

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: component tests and screenshots against the approved sheets; axe.
Estimated hand-written lines: ~2,300 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
