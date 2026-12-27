# A-13-03 Clinic web: the home page and its lists

Status: Planned · Tier: T0 (an amount on a shared screen) · PR: auto-merge · Branch: `feat/A-13-03-ui-home`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), criteria 1–9, 14, 15 and 19–33 on screen · Requirements: PLT-03, PLT-04, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33 · Decisions: ADR-0040, ADR-0047, OD-326 to OD-329
Needs: A-13-02, A-13-04.

## Goal
Each member lands on their day and what waits for them.

## Plan
Every row of the [contract](../specs/platform/A-13-screen-contract.md) owned by A-13-03, compared with `A13Home`, `A13Drawers`, `A13Statements` and `A13SheetComponents`.

1. `@shifa/ui`: WaitingList, HiddenFigure, SetupSteps from the approved sheet; FigureTile exists.
2. `HomePage` replaces the placeholder: parts by the server's answer, «كل الفروع» with its lines, the branch question of «الدور اليوم», the amount asked for only on «إظهار», setup steps, refresh marked as background (the menu's counts too), offline from the device's day, support session.
3. «بانتظار الموافقة» in «الصناديق» and in «كشوف الأطباء»; the strip of «التقارير» opens them. «حول التطبيق» in «حسابي».

The branch change and the return after an idle sign-out were part 2 of this slice: they are built in [A-13-04](A-13-04-ui-branch-change-and-return.md). Its notice (`BranchChangeNotice`) stands in the placeholder page and moves into the new one, above the title with the other notices (criteria 19, 26).

Tests written first: component states with RTL and axe; no request for the amount before the press, and each way it hides (7, 33). Journeys: owner's line then item; reception offline.
Estimated hand-written lines: ~5,500.
Reviewers: `reviewer`, `security-reviewer`, `critic` on the screenshots.

## Decisions
A-13 has three slices after its drawings, not two: on 2026-12-26 the branch change and the return were taken out as A-13-04, which needs no new route, so that they are built while A-13-02 is. The owner was told and gave the order to start all of them.

## Stopped at
Not started.
