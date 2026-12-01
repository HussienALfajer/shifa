# A-05-14 UI code 1b: walk-ins and arrival in A-04's views

Status: Planned · Tier: T1 · Branch: `feat/A-05-14-ui-walk-in-and-arrival`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «مراجع بدون موعد» and arrival; criteria 2–7, 13, 38, 39 on screen

After A-05-11 (it opens from the board). Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Reception adds a walk-in in under 30 seconds (search by the last phone digits or quick registration, a doctor in a shift now with its place, the ticket printed) and marks arrival and no-show from A-04's list view and appointment detail, whose history shows times, actors and devices.

## Plan
Contract rows of `A05WalkIn` and `A05Arrival` checked against the built API first; the walk-in drawer with every state (search, chosen, quick registration, similar chart, over capacity, saving, saved, no shift now, shift ended before saving) and the place preview (I13); A-04's list view gains the arrival column and reprint; the detail gains «حضر», «لم يحضر», its undo, the no-show count and the history with devices; the no-show count in booking and the chart card.

Tests written first: page tests per state; Playwright journeys against the real backend: a walk-in from search to ticket, a new chart walk-in, arrival and no-show with undo from the detail; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~2,700.

## From A-05-01
Screens `A05WalkIn` (11 states) and `A05Arrival` (8 states); improvement 13; spec criteria 38, 39; contract sections «مراجع بدون موعد» and arrival.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Screenshots: —
- Reviewer findings: —
