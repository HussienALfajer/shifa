# A-13-02 API: the home answer and the two waiting lists

Status: Planned · Tier: T0 (session activity; counts of money and patient work by role and branch) · PR: auto-merge · Branch: `feat/A-13-02-home-answer`
Spec: [A-13](../specs/platform/A-13-clinic-home.md), criteria 1–6, 9, 14, 22–25, 27–32 on the server · Requirements: PLT-03, PLT-42, PLT-43, PLT-45, SCH-31, SCH-33 · Decisions: ADR-0047, OD-326 to OD-329

## Goal
One request answers a member's whole home with the counts of the lists behind it, and the drawers and statements awaiting approval can be listed whatever their day or month.

## Plan
Delivers every row and "What the API lacks" item of the [contract](../specs/platform/A-13-screen-contract.md) owned by A-13-02.
1. **Contracts:** `Home` and its parts, `GET /home`, `GET /billing/sessions/waiting`, `GET /commissions/statements/waiting`, the header `x-shifa-background`; then the generated clients (`check-drift --full --fix`).
2. **Shared queries:** each item's count and oldest date comes from the module that owns the list, from the query the list uses: scheduling, booking, messaging, clinical, billing, commissions, reports (`overdueParts`, `waitingMonths`, `unbookedFollowUps` exist). The strip of «التقارير» counts from the same ones.
3. **Module `home`:** blocks by role and key; totals and branch lines inside the reader's branches; the branch's day in its time zone; setup steps from the data; each part fails alone into `failed[]`.
4. **Sessions:** `authenticate` checks the limits as always, and does not move `lastActiveAt` or the member's last activity for a marked request on a route that declares it; the same in `support-sessions.ts`.
5. Route matrix rows, isolation cases, the demo data with something waiting for every role.

Tests written first: each role, two roles, each key off (1, 2); every count equals the length of its list on one synthetic day (3, 27, 28); a day across midnight (4); one part failing (5); the answer has no name, phone, file number or amount (6); totals equal the lines, a one-branch member refused another's (9, 23); each setup step missing then done (14); both waiting lists across days and months, oldest first, by branch and tenant (22); no shift with and without somebody present (25); a marked request leaves the last activity, also in a support session, and a chart route ignores the mark, an expired session stays expired (30); oldest dates, average wait and next time (31, 32).
Estimated hand-written lines: ~3,500.
Reviewers: `reviewer`, `security-reviewer`. No table, permission key or migration; if one turns out to be needed, stop and tell the owner.

## Decisions
Claude's, as drawn: one answer and not one request per block, so a page costs one read a minute; a count that cannot be shared with its list is a defect of the plan, not a reason for a second query.

## Stopped at
Not started.
