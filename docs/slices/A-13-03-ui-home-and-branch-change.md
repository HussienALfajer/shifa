# A-13-03 Clinic web: the home page and its lists

Status: Done (#380, 2026-12-27) · Tier: T0 (an amount on a shared screen) · PR: auto-merge · Branch: `claude/project-thread-mpk8oa`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), criteria 1–9, 14, 15 and 19–33 on screen · Requirements: PLT-03, PLT-04, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33 · Decisions: ADR-0040, ADR-0047, OD-326 to OD-329
Needs: A-13-02, A-13-04.

## Goal
Each member lands on their day and what waits for them.

## Plan
Every row of the [contract](../specs/platform/A-13-screen-contract.md) owned by A-13-03, compared with `A13Home`, `A13Drawers`, `A13Statements` and `A13SheetComponents`.

1. `@shifa/ui`: WaitingList, HiddenFigure, SetupSteps from the approved sheet; FigureTile exists.
2. `HomePage` replaces the placeholder: parts by the server's answer, «كل الفروع» with its lines, the branch question of «الدور اليوم», the amount asked for only on «إظهار», setup steps, refresh marked as background (the menu's counts too), offline from the device's day, support session.
3. «بانتظار الموافقة» in «الصناديق» and in «كشوف الأطباء»; the strip of «التقارير» opens them. «حول التطبيق» in «حسابي».

The branch change and the return after an idle sign-out were part 2 of this slice: they are built in [A-13-04](A-13-04-ui-branch-change-and-return.md). Its notice (`BranchChangeNotice`) stood in the placeholder page and moved into the new one, above the title with the other notices (criteria 19, 26).

Tests written first: component states with RTL and axe; no request for the amount before the press, and each way it hides (7, 33). Journeys: owner's line then item; reception offline.
Estimated hand-written lines: ~5,500.
Reviewers: `reviewer`, `security-reviewer`, `critic` on the screenshots.

## Decisions
A-13 has three slices after its drawings, not two: on 2026-12-26 the branch change and the return were taken out as A-13-04, which needs no new route, so that they are built while A-13-02 is. The owner was told and gave the order to start all of them.

Claude's, all reversible, under the owner's delegation of 2026-12-26:
- **Refresh**: each minute while the tab is seen (20 s after no answer), at the return to the tab and to the connection, marked `x-shifa-background` with the menu's counts, so that it never keeps a session alive; none in a support session. A failed refresh keeps the figures with «كما وصلت …».
- **A member who lost the branch** (403 `branch_not_held`) gets what they still cover, by a second read without the branch.
- **Ages by kind**: days for follow-ups and installments, the nearest for appointments to move, the month for statements, the time passed for the rest. The place is named only in «كل الفروع».
- **«الدور اليوم»** asks for its branch only online and where there are several. A refused switch is said on the page, which is read again.
- **An item of several branches** opens in place; what waits in archived branches is the line «فروع مؤرشفة», which opens the list without a branch (that list holds them too).
- **The amount** is component state: gone at «إخفاء», on leaving, a change of branch, a hidden tab, the idle warning, no connection and after two minutes.
- **The setup steps** fold per person and clinic in `localStorage`; in memory only for a support session.
- **The waiting lists** are `?view=waiting`; the page opened from the menu stays by day or by month. The strip of «التقارير» opens the list over every branch (`branches=all` since the audit).
- **Sign-out** is the menu's alone, on «حول التطبيق» too (criterion 19).
- Small differences from the drawing: the weekday is followed by a comma, as every long date of the app; BranchLines is a component of its own, drawn in `A13Home` but not in the sheet; an average under a minute is said in words; the question of the branch has the dialog's «×» beside «إلغاء».

## Evidence
- `packages/web-shell/test/a13-home*.test.tsx`, `a13-waiting-lists.test.tsx`; stories of the four components with axe.
- `e2e/tests/clinic-web-a13-home.spec.ts` (5 steps, real API and database): the owner of every branch, the question of the board, the amount, reception without a connection, the two lists.
- The real app on demo data beside the drawings, light and dark, at 1366, 768 and 390 px, for the owner, a doctor, reception and accounts.
- A build under `NODE_ENV=development` registers no service worker, so `offline-shell.spec.ts` waits for ever: build the apps without it.

## Reviews
`critic` on 41 pictures of the real app. Fixed: «حول التطبيق» had a sign-out button where the way back was looked for; «بقية الصفحة محدّثة» was said when two parts had failed; the currencies joined by «+» as drawn; «إلغاء» in the branch question; icons of 24 px; an average of «0 د».

`reviewer` on 7a6dcdfc, nothing blocking. Fixed, each with a test:
- without a first answer, each probe took the page back to «loading» and the minutes to zero;
- another page opened while the branch was being switched was left for the item's list;
- the device's day replaced a newer answer of the server;
- a support session without a connection had no «إعادة المحاولة»;
- the amount was offered to a member without `reports.finance` when the first read failed;
- the caption named the lost branch over every branch's figures; the installments list opened in a new tab on other filters.

`security-reviewer`: the page left during a switch (the same as above) and, in the first draft of those fixes, one clinic's amount seen on another clinic's page. Fixed: the page starts afresh for another person or clinic, and the target of a switch goes with the session; both tested. Its second look (f544f76e) found the first closed; fixed after it: the amount and the report's filters follow the branch of the figures when the member loses theirs, and the device's day is compared by the server's clock.

What it left was closed by the [audit](../audits/A-13-2026-12-27.md).
