# A-13 screen-to-API contract

Status: Approved by the owner 2026-12-26, drawn in [A-13-01](../../slices/A-13-01-design-and-screen-contract.md) · Date: 2026-12-26 · Owner: product owner
Companion of [spec A-13](A-13-clinic-home.md) (ADR-0047). A row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read it
The rules of [A-06's contract](../billing/A-06-screen-contract.md) hold: one row per screen and state, `Money` as `{ currency, minor }`, keys not Arabic text, ids and dates only in URLs, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 5xx) not repeated. "Gap n" (ف) and "improvement n" are the numbered items of the slice file. **Owner** is the slice that delivers and tests the row: A-13-02 (API), A-13-03 (web), A-13-04 (web: the branch change and the return).

## Shared shapes
- **`Home`**: `branchId` (null = every branch the reader covers), `day` (the branch's date; with several branches in different zones, the first one's), `timeZone`, `generatedAt`, `main` (`my_queue`, `queue`, `billing`), `second` (`reports`, `papers`, or null), `mine` (`HomeQueue` or null), `queue` (`HomeQueue` or null), `billing` (`HomeBilling` or null), `received` (boolean: «المقبوض اليوم» may be asked for), `waiting[]` (`HomeItem`), `branches[]` (`HomeBranch`; empty for one branch and for a solo clinic), `setup` (`HomeSetup` or null), `failed[]` (`mine`, `queue`, `billing`, `waiting`, `branches`, `setup`; a block named there is null or empty, and `branches` fails with the figures it stands on).
- **`HomeQueue`**: `waiting`, `inRoom`, `toCome`, `done`, `noShow` (null in `mine`), `avgWaitMinutes` (null before anyone was called, and for several branches), `nextAt` (improvement 2; the next expected appointment's time, null when none), `working` (any shift today, or anyone present; gap 7).
- **`HomeBilling`**: `unpaidToday` (today's drafts too, as `GET /billing/invoices?state=unpaid_today` lists; gap 10), `openSessions` (sessions `open` or `counting` now, those of an earlier day too).
- **`HomeItem`**: `key`, `count` (never 0), `oldestAt` (improvement 1; its meaning per key is in the table below, null when it has none), `parts` (only `unsigned`: `overdue`, `addenda`; only `rates_stale`: `currencies[]`), `branches[]` (`branchId`, `count`; empty for what belongs to the clinic or to the doctor in every branch; what its sum lacks of `count` belongs to the clinic or to an archived branch). `oldestAt` is always an instant: a due day is its first moment in its branch, a month its first in Asia/Damascus.
- **`HomeBranch`**: `branchId`, `name`, `working`, `queue` (`waiting`, `done`) or `billing` (`unpaidToday`, `openSessions`), the other null, `items` (the sum of `waiting[].branches` of this branch; null when `waiting` failed). A line carries `queue` when the reader has the branch's queue, the doctor's own patients when they have only `mine`, else `billing` (gap 5). The role decides: the accountant holds `queue.view` and has no queue block.
- **`HomeSetup`**: five booleans and `missingRates[]` (currency codes: those with no clinic rate against the base currency in force). Null for anyone but an owner and once all are true. Each looks at the whole clinic, never at one branch:

| Step | Done when | Opens |
|---|---|---|
| `doctor` | An active member has the doctor role | `/team` |
| `hours` | An active doctor has a weekly shift in some branch | `/settings/scheduling/hours` |
| `appointmentType` | An active appointment type exists | `/settings/scheduling/types` |
| `pricedService` | An active service has a price | `/billing/services` |
| `rates` | Every enabled currency but the base one has had a clinic rate, of any day; a rate only out of date is `rates_stale`, never a setup step | `/billing/rates` |

No name of a patient, phone, file number, clinical word or amount is in `Home` (criterion 6): integers, ids, dates, codes and branch names.

## Waiting items
`count` is the length of the list the page shows for the same reader and branch (criterion 3), and both read one shared query in the module that owns the list.

| `key` | Who (role and key) | Counts | `oldestAt` | Opens |
|---|---|---|---|---|
| `own_drawer` | Reception, accountant · `billing.cash.session` | The reader's session in state `not_closed` (open or counting on an earlier branch day); one already counted and awaiting approval is not | When it was opened | `/billing/drawer` |
| `unsigned` | Doctor · `clinical.notes.write` | `overdue` and `newAddenda` of `GET /clinical/visits/unsigned`; not today's drafts, not empty ones (gap 9); the doctor's in every branch, as its page lists, so `branches[]` is empty | The oldest overdue visit's start, else the oldest addendum | `/visits/unsigned` |
| `own_moving` | Doctor · `appointments.manage` | The reader's rows of `GET /scheduling/needs-moving`; left out when `moving` is there (gap 6) | The nearest appointment | `/appointments/needs-moving` |
| `drawers` | Accountant, owner · `billing.cash.approve` | Sessions `awaiting_approval` of any day (gap 3) | When the oldest was counted | `/billing/sessions?view=waiting` |
| `rates_stale` | Accountant · `billing.rates.manage` | Rates out of date (`GET /billing/rates/now` not `fresh`): a currency on the clinic's rate counts once and belongs to the clinic; a branch's own rate counts once in its branch | null | `/billing/rates` |
| `requests` | Reception, owner · `booking.requests.decide` | `GET /booking/requests/count` | The oldest request | `/appointments/requests` |
| `moving` | Reception, assistant, owner · `appointments.manage` | `GET /scheduling/needs-moving/count` | The nearest appointment | `/appointments/needs-moving` |
| `messages` | Reception · `messages.send` | `GET /messaging/tasks/count` | The oldest task's creation | `/messages` |
| `follow_ups` | Reception · `messages.send` | `GET /messaging/follow-ups` | The oldest due day | `/messages/follow-ups` |
| `overdue` | Accountant, owner · `billing.view` | Installments past due, as the report's `overdue` | The oldest due day | `/reports/installments`, its filters reset first: overdue only, no doctor, home's branch or all, as the strip of «التقارير» does |
| `statements` | Owner · `commissions.approve` | Ended months not approved, of any doctor (gap 4) | The oldest month | `/reports/statements?view=waiting` |
| `late_visits` | Owner · `clinical.setup.manage` | The sum of `GET /clinical/visits/unsigned/by-doctor` | The oldest visit's start | `/visits/unsigned` |

Order on the page: as in this table. The role chooses, the key admits: a key given to another role adds nothing here.

## Rows
| Screen and state | Route | Answer used | Errors and what the screen does | Permission | Owner |
|---|---|---|---|---|---|
| Home, every role | `GET /home?branchId` (new; left out = the session's branch, or all) | `Home` | 403 `branch_not_held`: reads again without the id (a member whose role in the session's branch was taken has no clinic in the session, and chooses again where to work); 5xx or no answer on the first read: both parts say so with «إعادة المحاولة»; on a refresh the last figures stay with their time | Any signed-in member of the clinic; each block by its own key | A-13-02, A-13-03 |
| Loading | same | none | Skeletons in the two parts; the main button is there at once, from the session's roles | | A-13-03 |
| One part failed | same, 200 | `failed[]` | The part says so with «إعادة المحاولة», which reads the whole answer again; the others stay (criterion 5) | | A-13-02, A-13-03 |
| Recovery-code and session-end notices (criterion 19) | as built | | Stand above the page's title | | A-13-03 |
| Nothing waiting | same | `waiting: []` | «لا شيء ينتظرك الآن» | | A-13-03 |
| No shifts | same | `working: false` | «لا دوام اليوم»; with `mine` also «أوقات عملي» | | A-13-03 |
| Refresh | same, each 60 s while visible and on return to the page | | Sent with `x-shifa-background: 1`: the server answers and does not move the session's last activity (gap 11, criterion 4). None in a support session, which reads on entry and on «إعادة المحاولة»: each of its requests writes an audit row | | A-13-02, A-13-03 |
| Amount: hidden | none | | Nothing is requested | `received: true` | A-13-03 |
| Amount: shown | `GET /reports/revenue?period=today&branchIds=` (exists) | figure `received`: `value`, `own[]`; the query names no doctor, so the figure is there | 429, 5xx: «تعذّر تحميل المبلغ» with «إعادة المحاولة» | `reports.finance` | A-13-03 |
| Amount: hides again | none | the value is dropped from memory | On leaving, a branch change, a hidden tab, the idle warning, and after two minutes (improvement 3) | | A-13-03 |
| «كل الفروع»: lines | `GET /home` | `branches[]` | Pressing a line sends `POST /me/switch` and stays on home | A role that covers the clinic | A-13-02, A-13-03 |
| An item of one branch | `POST /me/switch` (exists), then the page | | 409 `branch_archived`, 403 `branch_not_held`: stays, says so, reads home again | | A-13-03 |
| An item of several branches | none | `HomeItem.branches[]` | Opens in place; a branch then works as the row above | | A-13-03 |
| «الدور اليوم» in «كل الفروع» (gap 2) | `POST /me/switch` | `branches[]` | Asks which branch, then switches and opens | `queue.view` | A-13-03 |
| Offline, reception's device | the device's day (A-05) | its own counts | Figures from the device with their time; «ينتظرك» says it needs the internet; no amount | | A-13-03 |
| Changes reception wrote offline, once the line is back | the desk's sync (A-05) | its results | Sent from home too, with the banner of «الدور اليوم»; what the server refused, or answered with something to look at, leads to «العمل دون اتصال» | `queue.offline` | A-13 audit |
| The menu's numbers | the three counts | | Of the session's branch; none in «كل الفروع», where home says how many wait and where. «طلبات الحجز» is in the menu when any branch takes requests | | A-13 audit |
| Offline, another device | none | the last answer in memory, with its time | Branch lines stay and cannot be pressed; the amount's row says it needs the internet. Without an answer: no connection and no figures | | A-13-03 |
| Support session | `GET /home` | as the owner's, every branch | Read-only and nothing switches: the bar names the clinic, branch lines are plain rows, an item and the main button open their page as the navigation does (a page of one branch on its first branch) | | A-13-02, A-13-03 |
| «تجهيز العيادة» | `GET /home` | `setup` | Each step opens its page; folded is kept in this browser by clinic and member | Owner | A-13-02, A-13-03 |
| «الصناديق», «بانتظار الموافقة» (gap 3) | `GET /billing/sessions/waiting?branchId&branches=all` (new; `all` = every branch where they approve, an archived one too) | `sessions[]` (`Session`), oldest first | Empty, loading, failed as drawn | `billing.cash.approve` | A-13-02, A-13-03 |
| «كشوف الأطباء», «بانتظار الموافقة» (gap 4) | `GET /commissions/statements/waiting` (new) | `items[]` (`StatementHead`), oldest month first | same | `commissions.view` | A-13-02, A-13-03 |
| «حسابي»: «حول التطبيق» | none | | A link to `/about` | | A-13-03 |
| Branch change, same page | `POST /me/switch` (exists), `GET /auth/session` | the new session | The page takes no press and no word until the answer. After no answer or a 5xx the session says whether the switch was taken; with no answer there either, the page says that it is not known. Every cached answer of the old branch is dropped before the page is drawn again; dialogs close; filters that name a doctor, room or branch are dropped | | A-13-04 |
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
5. Every request moves the session's `lastActiveAt` on the server (`sessions.service.ts`, `authenticate`), also one that no person made. A page that refreshes itself keeps a forgotten session alive there, and only the browser's own timer ends it. The header `x-shifa-background` marks such a request (gap 11). It is honoured only on routes that declare it: `GET /home` and the menu's counts (`/scheduling/needs-moving/count`, `/booking/requests/count`, `/messaging/tasks/count`, `/me/notices/count`); anywhere else it is ignored, so nobody reads a chart without showing as active. `GET /auth/session` is never marked: the browser works out its clock from that answer. The limits are checked as always, in both places that move the activity: `sessions.service.ts` and `support-sessions.ts`.

## Routes of the feature
New: `GET /home`, `GET /billing/sessions/waiting`, `GET /commissions/statements/waiting`. Used as they are: `POST /me/switch`, `GET /auth/session`, `GET /reports/revenue`. No route writes; no table, key or migration.
