# A-13-03 Clinic web: the home page, the branch change and the return after sign-out

Status: Planned · Tier: T0 (return after sign-in, an amount on a shared screen, writes in the right branch) · PR: auto-merge · Branch: `feat/A-13-03-ui-home`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), criteria 1–33 on screen · Requirements: PLT-03, PLT-04, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33 · Decisions: ADR-0040, ADR-0047, OD-326 to OD-329
Needs: A-13-02.

## Goal
Each member lands on their day and what waits for them, stays on their page when the branch changes, and returns to it after an automatic sign-out.

## Plan
Every row of the [contract](../specs/platform/A-13-screen-contract.md) owned by A-13-03, compared with `A13Home`, `A13Branch`, `A13Drawers`, `A13Statements` and `A13SheetComponents`.

**Part 1: the home page and its lists (~5,500 lines).**
1. `@shifa/ui`: WaitingList, HiddenFigure, SetupSteps from the approved sheet; FigureTile exists.
2. `HomePage` replaces the placeholder: parts by the server's answer, «كل الفروع» with its lines, the branch question of «الدور اليوم», the amount asked for only on «إظهار», setup steps, refresh marked as background (the menu's counts too), offline from the device's day, support session.
3. «بانتظار الموافقة» in «الصناديق» and in «كشوف الأطباء»; the strip of «التقارير» opens them. «حول التطبيق» in «حسابي».

**Part 2: branch change and return (~3,000 lines).**
1. One table says for every clinic route whether it stays or goes home; a route without a row fails a test.
2. Same page, new branch: caches of the old branch dropped before drawing, dialogs closed, filters of the old branch dropped; the question for unsaved typing on every page that has a leave question today; other tabs.
3. The page kept in `sessionStorage` at an idle sign-out, followed once under the conditions of criterion 16; the TV's pairing link.

Tests written first: component states with RTL and axe; no request for the amount before the press, and each way it hides (7, 33); the route table, stay or home, for every role (10–13); nothing of the old branch drawn after a change; return for the same person, and not for another person, another branch, after 12 hours, after «خروج», for an address from outside (16–18). Journeys: owner's line then item; queue and calendar across two branches; unsaved typing; two tabs; idle sign-out and return; reception offline.
Estimated hand-written lines: ~8,500, above 8,000 by the owner's choice of two slices; the reviewers run once per part.
Reviewers: `reviewer`, `security-reviewer`, `critic` on the screenshots.

## Decisions
Claude's: part 1 is finished and green before part 2 starts, in the same pull request; the routes' table is kept beside the router so a new page cannot forget it.

## Stopped at
Not started.
