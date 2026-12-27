# From A-13-03

- medium · in «كل الفروع» the menu's badges («تحتاج نقلاً», «طلبات الحجز», «الرسائل») count the first branch only (`appointments/branch.ts`), while the home page counts all of them, so the two numbers differ · when the menu's counts are next touched, or after the owner's walkthrough · A-13-03 critic
- low · on a phone the logo and the clinic's name stand 5 px apart and read as one phrase · when the header is next touched · A-13-03 critic
- low · the strip of «التقارير» counts the drawers of archived branches, and its list, opened from a session in one branch, asks the active branches only · when `GET /billing/sessions/waiting` or the strip is next touched · A-13-03 review
- low · words typed on another page while a change of branch asked for from the home page is still under way are lost without a question, as when another tab changes the branch (`branch-change/follow.ts`) · when the branch change is next touched · A-13-03 security review
- low · `GET /home` without a branch falls back to the session's branch, so a member whose role in it was just taken keeps «تعذّر التحميل» until they switch (`home.service.ts`) · when the home route is next touched · A-13-03 security review
