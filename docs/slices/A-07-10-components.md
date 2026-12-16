# A-07-10 Components approved at A-07-01

Status: Planned · Tier: T1 · Branch: `feat/A-07-10-components`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), section "Screens" (Component) · Requirements: CLN-06, CLN-32 · Decisions: ADR-0040, ADR-0046, OD-214

## Goal
The components drawn and approved at A-07-01 exist in `@shifa/ui` and on the design system: first the decimal text field (vitals, and A-06's percentages and cash units), then the others the design slice proposes (candidates: alert chip, vital tile with range mark and sparkline, note section with phrase chips, upload row with progress and resume, attachment thumbnail).

## Plan
1. Contracts — none.
2. Database — none.
3. API — none.
4. Web — each component with `/ui-component` from its approved sheet: "sheet and owner approval" checkpoint first, RTL, keyboard, axe, stories and screenshots; the decimal field keeps the value as a decimal string (no float on input, paste of Arabic digits and comma, min, max, step, one-decimal mask); A-06's percent and cash-unit inputs move to it. Design-system sync last (ADR-0040).
5. Flutter — none.
6. End-to-end — none.

Tests written first: component tests per state from the sheets (decimal field: typing, paste, Arabic-Indic digits, bounds, invalid, disabled, read-only, RTL), axe, screenshot stories.
Estimated hand-written lines: ~2,600 (re-estimated at A-07-01 checkpoint 4 with the approved list).

Runs in its own worktree beside the API slices once A-07-01 is merged.

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
