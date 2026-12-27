# A-13-04 Clinic web: the page after a branch change and after an idle sign-out

Status: Done (#378, 2026-12-26) · Tier: T0 (return after sign-in, writes in the right branch) · PR: auto-merge · Branch: `claude/project-thread-dqwavi`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), criteria 10–13, 16–18 and 26 on screen · Requirements: PLT-03, PLT-04, PLT-42 · Decisions: ADR-0040, ADR-0057, OD-180, OD-328, OD-329
Needs: nothing. It was part 2 of [A-13-03](A-13-03-ui-home-and-branch-change.md), taken out on 2026-12-26 so that it is built beside A-13-02: A-13 has three slices after its drawings, not two. The owner was told.

## Goal
A member who changes branch stays on their page, never loses typing without being asked, and comes back to it after an automatic sign-out.

## As built
All in `packages/web-shell/src/branch-change/`; no API, contract, table or `@shifa/ui` change.
- `clinic-routes.ts`: one row per route of clinic web: its title, who opens it, whether it is a record of the branch, what of the address is kept. A route without a row fails `test/a13-routes.test.ts`.
- `rebuild.tsx`: the page leaves the screen, the caches go, the address settles, the page is mounted afresh. So dialogs, filters and answers of the old branch cannot be carried over. Kept: the person's name and clinics, the device bound to the session (OD-180), and the day or view of the calendar, the drawers and the statements.
- `unsaved.ts`, `ask-switch.tsx`: every page with a question at leaving says what it holds; what can be saved is saved first, then the question is asked before the switch is sent.
- `notice.tsx`: why the person is on the home page, until it is closed or left.
- `return.ts`, `return-kept.ts`: `sessionStorage` holds the route's name, its ids and the ids of the person, clinic and branch, with the time; written by the idle limit only, followed once, erased by everything else. The pairing link's code is held in memory for ten minutes.

## Decisions
Claude's, all reversible:
- The question is also asked on a change of clinic, which lost the typing silently until now. A visit is left out there: the device keeps its words (A-07-16).
- A second tab with unsaved typing goes home as before; the tab that switches was asked.
- «ابقَ في …» stands first and is the main button, with the focus; the drawing has it last. `AlertDialog` puts the safe answer first everywhere.
- The question's text says «ما غيّرته في «…» وأنت في …», because Arabic prefixes cannot be joined to a branch's name. The role is said as «دورك في هذا الفرع: …» for the same reason.
- Whoever worked in one branch and is in «كل الفروع» after signing in again goes home: criterion 16 asks for the same branch.
- On a phone the header names the branch, as `A13Branch` draws it, but the clinic to who works in several: every clinic has a «الفرع الرئيسي» (found by the second look). The toast after a change of branch says «أنت الآن في فرع …», as drawn.
- A saved draft is said to be in «بانتظار التوقيع», its visit or the chart only to who writes notes in the new branch too; the others read «عد إلى ذلك الفرع للمتابعة», for the list does not open to them. The drawing has the first sentence alone.
- The dialog keeps its warning mark, as every `AlertDialog`; the drawing has none.
- Asked about also where there was no question at leaving: working hours, the queue's settings, the patient form. Short dialogs (a booking, a payment, a member, a branch) cannot be open while the header is pressed; a change from another tab closes them, as before.
- A page that is reloaded after its session ended has nobody to keep the page for, and nothing is kept.

## Evidence
- `test/a13-routes.test.ts`, `a13-branch-change.test.tsx`, `a13-return.test.tsx` (144 cases with the switcher's). They were written after the code, not before it, unlike the plan's rule.
- `e2e/tests/clinic-web-a13-branch.spec.ts` (7 steps, real API and database): a person who is a doctor in one branch and at reception in the other; the queue, a closed page, an open visit, unsaved settings, two tabs, the return after an idle sign-out through the second factor and the chooser, the pairing link.
- Found in the browser and fixed: a circular import that stopped the page in development; «تسجيل هذا الجهاز» asked again at each change of branch after «لاحقًا».

## Reviews
Of d2f9edd0: `reviewer`, `security-reviewer`, `critic`. Nothing written or shown in the wrong branch, no open redirect, no way past the second factor. Fixed in the next commit:
- the return to «تصدير بيانات العيادة» was not used up, so home led back to it;
- with two tabs, the one that heard «ended» after the other's idle sign-out lost its page;
- the notice outlived a change of clinic;
- the pages without a leave question above; the notice's words; the phone header and the toast; a support-session test that proved nothing, and the table of pages tested by one key each.

The second look (`security-reviewer`, 10023970) found the fixes sound, and the phone header above.

Left: the dialog's look in dark mode (`docs/backlog/ui.md`); the notice's place above the title comes with the new home page (A-13-03).
