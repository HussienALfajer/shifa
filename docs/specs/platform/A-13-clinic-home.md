# Spec A-13: the clinic's home page

Status: Approved by the owner 2026-12-26; drawings approved the same day, criteria 20–33 added ([A-13-01](../../slices/A-13-01-design-and-screen-contract.md), [contract](A-13-screen-contract.md)) · Date: 2026-12-26 · Risk tier: T0 (criteria 16–18 and 30 touch sign-in and sessions; the rest is T1) · Owner: product owner
Builds on [A-01b](A-01b-team-roles-branches-switcher.md), [A-05](../scheduling/A-05-queue-and-reception-day.md), [A-06](../billing/A-06-billing-three-currencies.md), [A-12](../reporting/A-12-reports-and-export.md), all merged. Decisions: ADR-0047; OD-326 to OD-329.

## Goal
After sign-in each member sees their day and what waits for them, and one press opens the screen they work on. It replaces the placeholder at `/`. Changing the branch no longer throws anyone off their page.

Requirements: PLT-03, PLT-04, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33.

## User stories
- Receptionist → signs in → «في الانتظار 6», «طلبات الحجز 2» → «الدور اليوم».
- Doctor → sees «في الانتظار 3» and «بانتظار التوقيع 4» → «دوري».
- Accountant → sees «صناديق بانتظار الموافقة 1» → opens it; presses «إظهار» to see what was received today.
- Owner of three branches in «كل الفروع» → the day's total and a line per branch; a new clinic's owner sees «تجهيز العيادة».
- Receptionist at «المواعيد» changes the branch → still at «المواعيد», now of the other branch.

## Acceptance criteria
The page (OD-326)
1. Three parts in this order: the main button, «اليوم», «ينتظرك». The role chooses the blocks and the permission key admits each one; several roles get the union, nothing twice. A member whose key was switched off sees no trace of the block.
2. | Role | Main button | «اليوم» | «ينتظرك» |
   |---|---|---|---|
   | Doctor | «دوري» | own queue: waiting, in the room, still to come, done | own unsigned visits and new addenda; own appointments to move |
   | Receptionist | «الدور اليوم» | the branch: waiting, in the room, still to come, done, no-show | booking requests; appointments to move; messages to send; follow-ups not booked; own drawer left open from an earlier day |
   | Assistant | «الدور اليوم» | as reception | appointments to move; «أوراق اليوم» as a second button |
   | Accountant | «الحسابات» | invoices of today not paid; open drawers; received today (hidden) | drawers awaiting approval; rates not updated; overdue installments; own drawer left open |
   | Owner | «الدور اليوم»; «التقارير» second | the branch, as reception; received today (hidden) | drawers awaiting approval; overdue installments; doctors' statements to approve; overdue unsigned visits; booking requests; appointments to move |
   With several roles the main button is the first of doctor, receptionist, assistant, owner, accountant.
3. Each waiting item shows its count and opens the page that lists the same things; the count equals that list. Zero hides the item; none at all reads «لا شيء ينتظرك الآن».
4. Figures are of the branch's day in its time zone. They refresh when the page is shown again and at least every 60 seconds while visible; a refresh never extends the idle limit.
5. One failing block says so with «إعادة المحاولة» and the others stay.

Privacy (OD-327)
6. No patient name, phone, file number or clinical word is on the page or in its API answer: counts only.
7. «المقبوض اليوم» needs `reports.finance`. It is hidden until «إظهار», and the amount is not requested before that press. It hides again on leaving the page, changing the branch, hiding the tab or the idle warning. It equals the figure of the revenue report for today, with its original currencies.
8. No page tells a cashier what their open drawer should hold (A-06).

Branches (OD-328, OD-329)
9. In «كل الفروع» the figures and items cover every branch, with a line per branch below: name, waiting, done, items waiting. Pressing a line switches to that branch and stays on home; pressing an item that belongs to one branch switches to it, then opens its page; one spread over several lists them first. A solo clinic shows no branch anywhere (PLT-03).
10. When only the branch changes, the person stays on the same page, rebuilt with the new branch's data. Nothing cached for the previous branch is shown, open dialogs close, and filters naming something of the previous branch are dropped.
11. They go home instead when the new branch's role does not open the page (a notice says so) or when the page is a record of the previous branch: a visit, its prescription or a report being written. A patient's chart stays, since charts are the clinic's.
12. A page with unsaved typing asks before the switch is sent; staying keeps the branch. Another tab that hears the switch follows 10 and 11, but one with unsaved typing goes home as today, so nothing typed for one branch is saved in another.
13. Changing the clinic, the person or the session still goes home.

Setting up a clinic (OD-329)
14. The owner sees «تجهيز العيادة» while a step is missing: an active doctor, a doctor's working hours, an appointment type, a service with a price, a rate for each enabled currency other than the base one. Each step opens its page. Done is worked out from the data, never stored or ticked by hand.
15. It can be folded to one line (kept in this browser) and goes when every step is done.

Back to your page after an automatic sign-out (OD-329)
16. After an idle sign-out, the same person signing in again in the same tab returns to the page they left, once, after the second factor and the clinic chooser, if within 12 hours, in the same clinic and branch, and still open to them. Otherwise home.
17. The tab keeps only the path, its ids and the person's, clinic's and branch's ids. It is erased by «خروج», «خروج الآن», the 12-hour limit, another person's sign-in, or use. Only a path of the app's own route list is followed, never an address from outside. Sign-in shows nothing of it.
18. Opening the TV's pairing link signed out returns to it after sign-in (identity backlog, A-05-15); no other address is accepted.

Kept from today
19. The recovery-codes and 12-hour notices stay. «حول التطبيق», with the licences it must show, moves to «حسابي»; sign-out stays in the menu; the second factor's state stays in «حسابي».

Added with the drawings (ف = gap of A-13-01)
20. «تجهيز العيادة» stands between the main button and «اليوم»; finished steps are one line (ف1).
21. In «كل الفروع» «الدور اليوم» asks which branch, with who waits in each, then switches and opens it (ف2).
22. «الصناديق» has «بانتظار الموافقة»: the drawers awaiting approval of any day, oldest first (ف3). «كشوف الأطباء» has the same for any ended month (ف4). Home and the strip of «التقارير» open these views.
23. For the accountant, whose home has no queue, a branch's line shows invoices not paid and open drawers. Items that belong to the whole clinic (statements, overdue unsigned visits) say «العيادة كلها», are in no branch's line, and the page says so (ف5). A doctor's «بانتظار توقيعك» covers every branch they work in.
24. An owner who is also a doctor sees «مرضاك أنت» first, then the branch as one line; their own appointments to move are inside the branch's item (ف6).
25. «لا دوام اليوم» shows only with no shift today and nobody present; also in a branch's line (ف7).
26. The notice of criterion 11 stays until it is closed or home is left; for a visit it says that it is saved in its branch (ف8).
27. The doctor's «بانتظار توقيعك» counts visits past the clinic's hours and new addenda, not today's drafts and not empty ones (ف9).
28. «فواتير اليوم لم تُدفع» includes today's drafts and says so (ف10).
29. In a support session nothing switches: branch lines are plain rows, items open their page directly, and home does not refresh by itself.
30. A refresh of home that nobody asked for, and the menu's own counts, are marked and do not move the session's last activity on the server; a chart or any other route ignores the mark (ف11).
31. Each item shows the age of its oldest, or the nearest date of an appointment to move (improvement 1).
32. The average wait stands under «في الانتظار» (one branch only) and the next appointment's time under «لم يحضروا بعد» (improvement 2).
33. The shown amount hides by itself after two minutes (improvement 3).

## Edge cases and offline
- A device that keeps reception's day (A-05) shows «اليوم» from it when the line is cut, with the offline banner; «ينتظرك» says it needs the internet. Another device keeps the last figures with their time, or says there is no connection.
- No shifts today: «لا دوام اليوم» with the main button still there. A doctor with no hours in this branch: the same, with «أوقات عملي».
- A role limited to one branch never receives another branch's counts, also when asked for by id.
- A support session sees the owner's page, read-only; steps and items open pages, nothing is written.

## Permissions
No new key. The home answer is open to every signed-in member of a clinic and holds only the blocks their keys admit: `queue.view`, `queue.call`, `appointments.manage`, `booking.requests.decide`, `messages.send`, `clinical.notes.write`, `clinical.setup.manage`, `clinical.documents.print`, `billing.view`, `billing.cash.session`, `billing.cash.approve`, `billing.rates.manage`, `reports.finance`, `commissions.approve`, `clinic.settings.manage`.

## Money, abuse and privacy
Tenant and branch scope come from the checked session. The page opens no chart, so it writes no read-audit row; a branch switch is audited as today. Never logged: amounts, counts by branch, the kept path. Risks: a return address used to send someone elsewhere (17, 18), a shared computer showing the last person's page (16, 17), a write in the wrong branch (12).

## Verification contract
| Criteria | Proof |
|---|---|
| Design | Drawings and screen contract approved by the owner; each contract row proven by a contract test; built screens compared with the drawings, light and dark |
| 1, 2, permissions | API tests: each role, two roles together, each key off; route matrix |
| 3, 4 | API tests: every count equals the length of its list on one synthetic day; a branch day across midnight |
| 5, 15, 19 | Component tests |
| 6 | Contract test: the answer has integers, ids, dates, codes and branch names only |
| 7, 8 | Component tests: no request before «إظهار», each way it hides again; API test: equals the revenue report |
| 9 | API tests of totals and lines, a one-branch role refused another's; journey: a line, then an item |
| 10–13 | Router tests over every clinic route (stay or home); journey: queue and calendar across two branches, a role that differs, unsaved typing, two tabs |
| 14 | API test per step, missing then done |
| 16–18 | Router tests: same and other person, 12 hours, second factor, chooser, sign-out by hand, foreign address; journey after an idle sign-out; `security-reviewer` |
| 20–29, 31–33 | API tests for the figures, counts and the two views; component tests for what is shown; the journeys of 9 and 10–13 |
| 30 | API test: a marked request leaves `lastActiveAt`, an unmarked one or a route that does not declare it moves it, in a support session too; an expired session stays expired |
| Offline | Journey on a reception device with the network cut |

## Screens
Clinic web, Arabic RTL, light and dark, at 1366 × 768, tablet 768 × 1024 and phone 390 × 844.
- **«الرئيسية»**: purpose, the day and what waits. One drawing per role, and one owner who is also a doctor. States: loading; nothing waiting; no shifts today; one block failed; offline with and without the device's day; amount hidden, loading, shown, failed; long branch names; support session.
- **«الرئيسية» in «كل الفروع»**: totals, a line per branch, an item spread over several branches.
- **«تجهيز العيادة»** on the owner's home: nothing done, some done, folded.
- **Changing the branch**: the question for unsaved typing; the notice that the page is not open in this branch.

## Out of scope
Charts and comparisons (they are in «التقارير»), arranging or choosing blocks, a home for admin web, patient names on home, returning after a sign-out by hand.

## Decisions taken by Claude
- One API answer for the whole page; the amount comes from the existing revenue report. No new table, permission key or migration.
- The line per branch is for any member whose role covers the whole clinic, not the owner alone.
- What an item, a figure and a step mean is in criteria 2, 3 and 14; the 60 seconds and the 12 hours are defaults.
- A patient's chart stays on a branch change; a visit, a prescription and a report being written do not.
- The return after an idle sign-out works in the same browser tab only, the narrowest reading of «the same device».

## Open questions
None.
