# From A-13-02

- medium · `waitingStatements` (reports) reads every collection in no statement, so a clinic that never approves statements has all of them read each minute by `GET /home` (0.8 s for a year of 45,000 visits) · when a clinic passes its second year, or the home page is slow on the clinic's server · A-13-02 review
- low · `GET /commissions/statements/waiting` still prices every line of each waiting month (3 to 4 s for a whole year of five doctors, none approved, once months are read six at a time) · when a second year can wait unapproved, or `year-speed` comes near its limit again · A-13-02 review, issue 389, `year-speed.test.ts`
