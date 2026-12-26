# A-13-01 Design slice: the clinic's home page and the branch change

Status: Done (#375, 2026-12-26) · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge · Branch: `claude/clinic-homepage-by-role-umppjl`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), section "Screens" (all of it) · Requirements: PLT-03, PLT-04, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33 · Decisions: ADR-0047, ADR-0053, OD-326 to OD-329

## Goal
The owner tries every role's home and every state in Play, keeps or drops each drawn gap answer and improvement knowing its cost, and approves the [screen-to-API contract](../specs/platform/A-13-screen-contract.md) that A-13-02 and A-13-03 build.

## What is drawn
One checkpoint. Page "Proposals" of "Shifa Screens · Clinic web", below everything already there: `A13Home` (seven people, 21 more states), `A13Branch` (the branch change; «حول التطبيق»), `A13Drawers` and `A13Statements` (the two lists an item opens), `A13SheetComponents` (WaitingList, HiddenFigure, SetupSteps); tablet or phone beside each. Every total is the sum of its branches.

Spec gaps answered on the drawing (amber «ف»):

| # | Gap | Answer drawn | Slice |
|---|---|---|---|
| ف1 | Where «تجهيز العيادة» stands beside the three parts | Between the main button and «اليوم», until it is done | A-13-03 |
| ف2 | «الدور اليوم» in «كل الفروع», a page of one branch | It asks which branch, then switches and opens | A-13-03 |
| ف3 | Drawers awaiting approval are listed for one day, counted for all | «الصناديق» gains «بانتظار الموافقة», of any day | A-13-02, A-13-03 |
| ف4 | Doctors' statements are listed for one month, counted for all | «كشوف الأطباء» gains «بانتظار الموافقة», of any month | A-13-02, A-13-03 |
| ف5 | A branch's line for an accountant, who has no queue; what belongs to the whole clinic | Unpaid invoices and open drawers; clinic-wide items say «العيادة كلها», are in no line, and the page says so | A-13-02, A-13-03 |
| ف6 | An owner who is a doctor: two sets of the same figures | Two named groups, the branch's as one compact line; own appointments to move are inside the branch's | A-13-02, A-13-03 |
| ف7 | When a day counts as without shifts | No shift and nobody present; also in a branch's line | A-13-02 |
| ف8 | How long the "not open in this branch" notice stays | On the page until it is closed or left, not a passing toast | A-13-03 |
| ف9 | Which visits count as waiting for signature | Those past the clinic's hours and new addenda, as «دوري» counts; not the one being written | A-13-02 |
| ف10 | Whether today's drafts are «لم تُدفع» | Yes, as the list in «الحسابات» has them | A-13-02 |
| ف11 | Every request extends the session on the server, also a refresh nobody made (not visible on screen) | A refresh is marked and does not; the menu's counts too | A-13-02 |

Improvements (blue numbers):

| # | Improvement | Source | Lines | Slices |
|---|---|---|---|---|
| 1 | The age of the oldest under each item («أقدمها منذ 3 أيام») | Task lists sorted by overdue, today and later ([Digitail](https://help.digitail.io/en/articles/11501972-overview-of-the-my-dashboard-page)) | ~90 | A-13-02, A-13-03 |
| 2 | The average wait and the next appointment's time under the figures | The board has the average already; Claude's own for the next time | ~50 | A-13-02, A-13-03 |
| 3 | «المقبوض اليوم» hides by itself after two minutes | Amounts hidden until asked for are common in banking apps ([N26](https://n26.com/en-de/blog/discreet-mode)); the reception's screen faces patients | ~20 | A-13-03 |

Recommended against, not drawn: comparisons with yesterday and charts (they are in «التقارير»); a personal order of the blocks (support cannot know what a member sees); figures as links to a filtered board (the main button opens it); an alert sound (the bell has its own); quick buttons for a new patient or appointment (one press away in both pages).

## Decisions
By Claude, each undone by an edit of the drawing: the waiting figure is alone on its line below a wide page; the page keeps the built frame, with the navigation's labels on a tablet; the queue's figures use the board's own words.

## Evidence
- Every state rendered in light, with dark, tablet and phone samples, by a local renderer: nothing missing, no overflow, no script error. Not checked in the canvas's own viewer.
- `critic`, one round: 15 claims, all answered on the boards (support session without a switch, the switcher on a phone and for a solo clinic, numbers that disagreed between states, clinic-wide items named, the hidden amount in one row, larger figures and touch targets on a phone, «ابقَ» as the main button, notices drawn).
- `reviewer` on the contract against the code: 12 findings, all fixed in it (whose branch line shows what, the filters of «الأقساط», rates across branches, support sessions, where the background mark holds, the setup steps, dates per item).

## The owner's answer (2026-12-26)
Everything approved: the drawings, the eleven gap answers and the three improvements; they are criteria 20–33 of the spec. For the build the owner chose two slices instead of the three proposed: [A-13-02](A-13-02-home-answer-and-lists.md) (API), then [A-13-03](A-13-03-ui-home-and-branch-change.md) (all of the web, in two parts).

## Stopped at
Done.
