# From A-13-02

- medium · `waitingStatements` (reports) reads every collection in no statement, so a clinic that never approves statements has all of them read each minute by `GET /home` (0.8 s for a year of 45,000 visits) · when a clinic passes its second year, or the home page is slow on the clinic's server · A-13-02 review
- medium · `GET /commissions/statements/waiting` builds each waiting month in full (5 s for a whole year of five doctors, none approved) · when an owner has more than a few months waiting · A-13-02 review, `year-speed.test.ts`
- medium · a member with a role for the whole clinic and accounts in one branch only sees that branch's drawer or overdue item in «كل الفروع», but its list answers 403 until they switch to the branch: the item's link switches to a branch of the item first · A-13-03, when the item links are built · A-13-02 security review
