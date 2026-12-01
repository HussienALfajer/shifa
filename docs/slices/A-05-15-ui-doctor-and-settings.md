# A-05-15 UI code 2b: «دوري», «إعدادات الدور» and «الشاشات»

Status: Planned · Tier: T1 · Branch: `feat/A-05-15-ui-doctor-and-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens «دوري», «إعدادات الدور», «الشاشات»; criteria 10, 29, 43–45 on screen

After A-05-03, A-05-04, A-05-06 and A-05-10; may run beside A-05-12. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Doctors call their own queue from a phone or tablet; the owner sets each doctor's walk-in rule and room, the branch's ticket width and label, and pairs, renames and revokes screens.

## Plan
Contract rows of `A05MyQueue`, `A05QueueSettings` and `A05Screens` checked against the built API first; «دوري» on phone and tablet with every state (connection lost, a press under a minute asked once, I20; screen kept awake, I21); «إعدادات الدور» as a tab beside A-04's settings, with the live example (I18) and the test ticket (I17); «الشاشات» with the three-step add, wrong, expired and locked codes, revoke, and the add page prefilled from the TV's QR (I19).

Tests written first: page tests per state; Playwright: «التالي» from «دوري» shows on the board within 2 s, pairing and revoke end to end with a TV page; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~2,800.

## From A-05-01
Screens `A05MyQueue` (12 states), `A05QueueSettings` (6), `A05Screens` (10); improvements 17–21; spec criteria 43–45; contract sections «دوري», «إعدادات الدور», «الشاشات».

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Screenshots: —
- Reviewer findings: —
