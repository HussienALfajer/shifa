# A-13 screen-to-API contract

Status: Proposed, drawn in [A-13-01](../../slices/A-13-01-design-and-screen-contract.md), waits for the owner · Date: 2026-12-26 · Owner: product owner
Companion of [spec A-13](A-13-clinic-home.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read it
The rules of [A-06's contract](../billing/A-06-screen-contract.md) hold: one row per screen and state, `Money` as `{ currency, minor }`, keys not Arabic text, ids and dates only in URLs, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 5xx) not repeated. "Gap n" (ف) and "improvement n" are the numbered items of the slice file. **Owner** is the slice that delivers and tests the row: A-13-02 (API), A-13-03 (home and lists), A-13-04 (branch change and return).

## Shared shapes
- **`Home`**: `branchId` (null = every branch the reader covers), `day` (the branch's date; with several branches in different zones, the first one's), `timeZone`, `generatedAt`, `main` (`my_queue`, `queue`, `billing`), `second` (`reports`, `papers`, or null), `mine` (`HomeQueue` or null), `queue` (`HomeQueue` or null), `billing` (`HomeBilling` or null), `received` (boolean: «المقبوض اليوم» may be asked for), `waiting[]` (`HomeItem`), `branches[]` (`HomeBranch`; empty for one branch and for a solo clinic), `setup` (`HomeSetup` or null), `failed[]` (`mine`, `queue`, `billing`, `waiting`, `branches`, `setup`).
- **`HomeQueue`**: `waiting`, `inRoom`, `toCome`, `done`, `noShow` (null in `mine`), `avgWaitMinutes` (null before anyone was called, and for several branches), `nextAt` (improvement 2; the next expected appointment's time, null when none), `working` (any shift today, or anyone present; gap 7).
- **`HomeBilling`**: `unpaidToday` (today's drafts too, as `GET /billing/invoices?state=unpaid_today` lists; gap 10), `openSessions`.
- **`HomeItem`**: `key`, `count` (never 0), `oldestAt` (improvement 1; null when it has none), `parts` (only `unsigned`: `overdue`, `addenda`; only `rates_stale`: `currencies[]`), `branches[]` (`branchId`, `count`; empty for what belongs to the clinic).
- **`HomeBranch`**: `branchId`, `name`, `working`, `a`, `b` (waiting and done; for a reader without `queue.view`, unpaid invoices and open drawers; gap 5), `items` (the sum of `waiting[].branches` of this branch).
- **`HomeSetup`**: `doctor`, `hours`, `appointmentType`, `pricedService`, `rates` (booleans), `missingRates[]` (currency codes). Null for anyone but an owner and once all are true.

No name of a patient, phone, file number, clinical word or amount is in `Home` (criterion 6): integers, ids, dates, codes and branch names.

## Waiting items
`count` is the length of the list the page shows for the same reader and branch (criterion 3), and both read one shared query in the module that owns the list.

| `key` | Who (role and key) | Counts | Opens |
|---|---|---|---|
| `own_drawer` | Reception, accountant · `billing.cash.session` | The reader's session opened on an earlier branch day and not closed | `/billing/drawer` |
| `unsigned` | Doctor · `clinical.notes.write` | `overdue` and `newAddenda` of `GET /clinical/visits/unsigned`; not today's drafts, not empty ones (gap 9) | `/visits/unsigned` |
| `own_moving` | Doctor · `appointments.manage` | The reader's rows of `GET /scheduling/needs-moving`; left out when `moving` is there (gap 6) | `/appointments/needs-moving` |
| `drawers` | Accountant, owner · `billing.cash.approve` | Sessions `awaiting_approval` of any day (gap 3) | `/billing/sessions?view=waiting` |
| `rates_stale` | Accountant · `billing.rates.manage` | Enabled currencies whose `GET /billing/rates/now` state is not `fresh` | `/billing/rates` |
| `requests` | Reception, owner · `booking.requests.decide` | `GET /booking/requests/count` | `/appointments/requests` |
| `moving` | Reception, assistant, owner · `appointments.manage` | `GET /scheduling/needs-moving/count` | `/appointments/needs-moving` |
| `messages` | Reception · `messages.send` | `GET /messaging/tasks/count` | `/messages` |
| `follow_ups` | Reception · `messages.send` | `GET /messaging/follow-ups` | `/messages/follow-ups` |
| `overdue` | Accountant, owner · `billing.view` | Installments past due, as the report's `overdue` | `/reports/installments` |
| `statements` | Owner · `commissions.approve` | Ended months not approved, of any doctor (gap 4) | `/reports/statements?view=waiting` |
| `late_visits` | Owner · `clinical.setup.manage` | The sum of `GET /clinical/visits/unsigned/by-doctor` | `/visits/unsigned` |

Order on the page: as in this table. The role chooses, the key admits: a key given to another role adds nothing here.

## Rows
| Screen and state | Route | Answer used | Errors and what the screen does | Permission | Owner |
|---|---|---|---|---|---|
| Home, every role | `GET /home?branchId` (new; left out = the session's branch, or all) | `Home` | 403 `branch_not_held`: reads again without the id; 5xx or no answer on the first read: both parts say so with «إعادة المحاولة»; on a refresh the last figures stay with their time | Any signed-in member of the clinic; each block by its own key | A-13-02 |
| Loading | same | none | Skeletons in the two parts; the main button is there at once, from the session's roles | | A-13-03 |
| One part failed | same, 200 | `failed[]` | The part says so with «إعادة المحاولة», which reads the whole answer again; the others stay (criterion 5) | | A-13-02, A-13-03 |
| Recovery-code and session-end notices (criterion 19) | as built | | Stand above the page's title | | A-13-03 |
| Nothing waiting | same | `waiting: []` | «لا شيء ينتظرك الآن» | | A-13-03 |
| No shifts | same | `working: false` | «لا دوام اليوم»; with `mine` also «أوقات عملي» | | A-13-03 |
| Refresh | same, each 60 s while visible and on return to the page | | Sent with `x-shifa-background: 1`: the server answers and does not move the session's last activity (gap 11, criterion 4) | | A-13-02, A-13-03 |
| Amount: hidden | none | | Nothing is requested | `received: true` | A-13-03 |
| Amount: shown | `GET /reports/revenue?period=today&branchIds=` (exists) | figure `received`: `value`, `own[]`; the query names no doctor, so the figure is there | 429, 5xx: «تعذّر تحميل المبلغ» with «إعادة المحاولة» | `reports.finance` | A-13-03 |
| Amount: hides again | none | the value is dropped from memory | On leaving, a branch change, a hidden tab, the idle warning, and after two minutes (improvement 3) | | A-13-03 |
| «كل الفروع»: lines | `GET /home` | `branches[]` | Pressing a line sends `POST /me/switch` and stays on home | A role that covers the clinic | A-13-02, A-13-03 |
| An item of one branch | `POST /me/switch` (exists), then the page | | 409 `branch_archived`, 403 `branch_not_held`: stays, says so, reads home again | | A-13-03 |
| An item of several branches | none | `HomeItem.branches[]` | Opens in place; a branch then works as the row above | | A-13-03 |
| «الدور اليوم» in «كل الفروع» (gap 2) | `POST /me/switch` | `branches[]` | Asks which branch, then switches and opens | `queue.view` | A-13-03 |
| Offline, reception's device | the device's day (A-05) | its own counts | Figures from the device with their time; «ينتظرك» says it needs the internet; no amount | | A-13-03 |
| Offline, another device | none | the last answer in memory, with its time | Branch lines stay and cannot be pressed; the amount's row says it needs the internet. Without an answer: no connection and no figures | | A-13-03 |
| Support session | `GET /home` | as the owner's, every branch | Read-only and nothing switches: the bar names the clinic, branch lines are plain rows, an item and the main button open their page as the navigation does (a page of one branch on its first branch) | | A-13-02, A-13-03 |
| «تجهيز العيادة» | `GET /home` | `setup` | Each step opens its page; folded is kept in this browser by clinic and member | Owner | A-13-02, A-13-03 |
| «الصناديق», «بانتظار الموافقة» (gap 3) | `GET /billing/sessions/waiting?branchId` (new) | `sessions[]` (`Session`), oldest first | Empty, loading, failed as drawn | `billing.cash.approve` | A-13-02, A-13-03 |
| «كشوف الأطباء», «بانتظار الموافقة» (gap 4) | `GET /commissions/statements/waiting` (new) | `items[]` (`StatementHead`), oldest month first | same | `commissions.view` | A-13-02, A-13-03 |
| «حسابي»: «حول التطبيق» | none | | A link to `/about` | | A-13-03 |
| Branch change, same page | `POST /me/switch` (exists), `GET /auth/session` | the new session | Every cached answer of the old branch is dropped before the page is drawn again; dialogs close; filters that name a doctor, room or branch are dropped | | A-13-04 |
| Branch change, unsaved typing | none before the answer | | «البقاء في فرع …» sends nothing; «انتقل دون حفظ» sends the switch | | A-13-04 |
| Page not open in the new branch | as the change | the new role's rights | Home with the notice (gap 8), until it is closed or left | | A-13-04 |
| A visit, a prescription, a report being written | as the change | | Settled first as today (A-07-16); then home with the notice that it stayed in its branch | | A-13-04 |
| Another tab hears the change | none | | As the rows above; with unsaved typing it goes home as today | | A-13-04 |
| Return after an idle sign-out | none | `sessionStorage`: route name, its ids, member, clinic, branch, time | No match in any of them, or the page not open now: home, nothing said | | A-13-04 |
| The TV's pairing link, signed out | none | the code of `/settings/screens/add` only | Any other address is ignored | `queue.setup.manage` | A-13-04 |

## What the API lacks today
1. No route answers a clinic's home: a page would need up to 12 requests, one per count and branch. `GET /home` answers once.
2. The drawers awaiting approval are listed for one day and counted for all; the doctors' statements are listed for one month and counted for all. The two `waiting` routes close both, and the strip of «التقارير» opens them too.
3. `needs-moving/count`, `requests/count` and `tasks/count` need a branch each; `Home` sums them in one read inside the reader's branches.
4. `QueueSummary` has no figure for those still to come; `HomeQueue.toCome` counts today's expected appointments that nobody marked present, cancelled or absent, as the board's «لم يحضروا بعد».
5. Every request moves the session's `lastActiveAt` on the server (`sessions.service.ts`, `authenticate`), also one that no person made. A page that refreshes itself keeps a forgotten session alive there, and only the browser's own timer ends it. The header `x-shifa-background` marks such a request (gap 11); the counts the menu already refreshes send it too. It can only shorten a session's life, never lengthen it, so a client that sets it gains nothing.

## Routes of the feature
New: `GET /home`, `GET /billing/sessions/waiting`, `GET /commissions/statements/waiting`. Used as they are: `POST /me/switch`, `GET /auth/session`, `GET /reports/revenue`. No route writes; no table, key or migration.
