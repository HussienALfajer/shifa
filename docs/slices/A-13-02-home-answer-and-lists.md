# A-13-02 API: the home answer and the two waiting lists

Status: Done (#379, 2026-12-26) · Tier: T0 (session activity; counts of money and patient work by role and branch) · PR: auto-merge · Branch: `claude/project-thread-4x4qo2`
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
Claude's, as drawn: one answer and not one request per block, so a page costs one read a minute; a count that cannot be shared with its list is a defect of the plan, not a reason for a second query. While building:
- **The mark is part of the contract.** `background: true` in `defineContract` is the only list of the routes that honour `x-shifa-background: 1`; the guard reads it, the boot check refuses it on a write or a route without a permission, and OpenAPI documents the header there. `GET /home` is guarded by `clinic.capabilities.view`, which every clinic role holds.
- **Roles and keys are asked in each branch.** A member who is a doctor in one branch and reception in another gets each block over the branches where the role is. A role held only in named branches has no «كل الفروع» (the switcher asks for a branch), as before.
- **One snapshot, a savepoint per part.** A part that fails is named in `failed` and logged by class only. The due no-shows are written before the snapshot, as before each read of the board; where that fails, the queue block is named as failed instead of shown late.
- **`branches` fails with the figures it stands on.** `HomeBranch.items` is null when `waiting` failed, so a line never says 0 for what was not read.
- **Archived branches:** a drawer awaiting approval and an overdue installment of an archived branch count in «كل الفروع» and have no line, as their lists show them.
- **`oldestAt` is always an instant:** a due day is its first moment in its branch, a month its first in Asia/Damascus.
- **Nothing twice:** `own_moving` leaves out the branches of `moving`; when every branch's queue is only the reader's own («مرضاي فقط»), the queue block is left out beside `mine`.
- **`own` figures only** in a doctor's branch line; `working` for the accountant comes from the day of the queue, which their key lets them read.
- `HomeSetup.missingRates` names the currencies without a clinic rate against today's base currency; a rate dated later does not count yet.
- `overdueParts` (also the strip of «التقارير») now reads only the invoices with an installment due, not every open one: home asks each minute.
- **After the review:** `GET /home` takes 60 reads a minute for each member, then 429; a list that shows every branch at once (overdue, drawers awaiting approval) is counted wherever its key is held, once the role admits the item in one branch; an item to move over several branches is dated by the nearest to come, else the last missed; what an approved statement holds is not read to find the waiting ones.
- **The day's figures do not place anybody in a queue.** They read the board's rows (`dayRows`), and ask for shifts only of doctors with hours there, until one has some: with the shifts of every doctor, the route matrix (a clinic of 108 branches) spent 117 s on `GET /home` for all its callers, now 12 s.

## Locked test changes
The tests were written before the code and never run then. Corrected on the first run, no expectation loosened: an appointment asked for online needs `source: 'web'`; members and support grants are made before the clock moves (their rows are checked against the database's clock); the chart route of the ignored mark is `/patients/:id`; a member of two branches chooses one first.

## Evidence
- Tests of the slice in `apps/api/test/home/` and the suites beside it (queue, billing, reports, clinical, messaging, online booking, appointments, identity, support access, architecture, contract).
- `pnpm verify` on the final tree.
- Demo clinic (`pnpm app:up`): `GET /home` answered 200 for owner, doctor, reception and accountant in 98 to 273 ms, each with something waiting.
- A year of 45,000 visits (`year-speed.test.ts`): `GET /home` 0.8 s with no statement approved, its worst case.
- Reviews of `6cf2cd60`: security, one low (no limit per member), fixed; correctness, nothing blocking, all fixed except what `docs/backlog/from-A-13-02.md` keeps.
- Second look at the fixes, `df8c1979`: security, nothing; correctness, one (a number in a shift that has begun was dated as missed), fixed after it with its test.
