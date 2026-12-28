# B-01-04 Components: the mouth and the tooth card

Status: Planned · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 5, 7–10, 21, 22 · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-04 · Requirements: DEN-01 to DEN-07
Needs: B-01-02 (the chart package). Approved drawings: [`design/screens/dental-chart/`](../../design/screens/dental-chart/README.md).

## Goal
The approved solid mouth, its flat stand-in and the tooth card are product components that take the same records and give the same presses.

## Plan
1. A package `packages/mouth` for the drawing, loaded only when a mouth is shown: the solid mouth (three.js), the flat one (SVG), one interface; geometry made ahead of time where it shortens the opening.
2. The choice of drawing: solid by default; flat without WebGL, or where the device proves too slow, and by the person's own choice, remembered on the device.
3. In `packages/ui`: the tooth card, the item picker with number keys, the legend, the status patterns; tokens added to `packages/tokens` first.
4. Keyboard and screen reader: every tooth is a button with its name and what it has, in both drawings.
5. Stories with RTL, axe and screenshots, light and dark, laptop, tablet, phone.
6. Bundle check: the clinic's other pages do not load three.js.

Tests written first: the same press on both drawings gives the same tooth and surface; each status told by pattern and word; opening and press budgets with the processor slowed (21); no WebGL gives the flat one; axe.
Estimated hand-written lines: ~6,000.
Reviewers: `reviewer`; `critic` on the screenshots before the owner sees them. An impacted tooth shows as come through on the solid mouth: keep it, and ask the dentist who tries the chart.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
