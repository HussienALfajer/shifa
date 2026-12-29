# B-02-03 Screens: treatments, plans, offer and answer

Status: Planned · Tier: T0 (prices and acceptance on screen) · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 1–15, 24 on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-03 · Requirements: DEN-28 to DEN-30, DEN-33
Needs: B-02-02.

## Goal
The owner prices the treatments; the dentist writes, offers and prints a plan and records the answer.

## Plan
1. «الأسعار والخدمات»: dental details, picking, many prices.
2. «الخطط» in the visit and on the chart, every state; the plan with phases, alternatives, discounts and totals.
3. Offering, print preview, the patient's answer with the signature pad (made in `packages/ui`, used again by B-02-10).
4. Teeth of a plan marked on the chart's list.

Tests written first: journeys: chart to offer to partial acceptance; an edited offer keeps what was accepted; conflict; no prices for an assistant; axe in light and dark.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `critic` on screenshots compared with the drawings.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
