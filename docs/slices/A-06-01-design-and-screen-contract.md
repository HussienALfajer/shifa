# A-06-01 Design slice: every A-06 screen and the screen-to-API contract

Status: Done (#254, 2026-12-11) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-06-01-design-and-screen-contract`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), section "Screens" (all of it), criteria 1–33 as seen on screen · Requirements: BIL-01 to BIL-33, BIL-35, BIL-36 (daily close), SCH-05, SCH-31, PLT-03 · Decisions: ADR-0018, ADR-0031, ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, OD-08, OD-09, OD-29, OD-80, OD-170, OD-186 to OD-190

First slice of A-06 (ADR-0047, ADR-0053): nothing of A-06 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-06 screen in Play (today's rates in every state, an invoice from the queue card to paid, the mixed payment of the spec's story with change and rounding, a partial payment and an installment plan, a deposit, a refund and a void, a drawer opened and closed blind with a difference sent for approval, a sale offline and its remap after sync, every receipt width and the Z report, then the owner's and accountant's screens), keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-06-02 to A-06-08 build and A-06-10 to A-06-13 draw from.

## Plan
**Research first** (ADR-0053): the repository's research on billing and cash (`docs/research/README.md`: RN-09 multi-currency billing, RN-07 competitors, RN-11 the reception day, RN-16 money primitives; S1 and S3 spike results for offline and Arabic print; `docs/domain/billing-multicurrency.md`), then Claude's own research where it is thin (multi-currency POS tender screens and change in two currencies, blind close and Z reports in retail POS, how cashiers enter notes quickly, Syrian and Turkish note denominations in 2026, receipt layouts at 58/80 mm with several currencies, rate-board practice at exchange offices, installment and deposit flows in clinic software), cited in this file.

Every board as in A-05-01: Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components (Drawer «wide», Dialog, AlertDialog, RecordList, DescriptionList, NumberInput, SegmentedControl, Select, Callout, PageBanner, Badge, Toast, EmptyState, Skeleton, Ticket's print frame); `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024 (the reception tablet), phone 390 where the spec puts a screen on it; receipts 58, 80 mm and A5, the Z report A4 and 80 mm; Western digits (OD-20); synthetic names and amounts from `@shifa/testing` only; every state reachable; checked for literal colours, unknown tokens and hand-drawn copies before showing. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049), below the A-05 rows.

Synthetic scenario for every board: the A-05 clinic «مجمع النجار الطبي», فرع الشهباء (SYP, TRY, USD on) and فرع اعزاز (TRY and USD), base USD, rates 1 USD = 145.25 SYP receive / 144.50 give and 1 USD = 41.80 TRY; the spec's stories (ريم أحمد's «معاينة» 1,500 ل.س; the 400 USD implant paid 200 USD + 4,000 TRY + 18,000 SYP; half paid with an installment next month; a −20 TRY close).

### Checkpoint 1 — reception and cashier (owner approval, one screen at a time)
- `A06Rates` «أسعار اليوم» card on the reception board (A-05's `A05Board`) and the billing home: fresh, stale «السعر قديم», none today (foreign tenders blocked), offline (last synced); the CBS reference was later removed by the owner.
- `A06Invoice` drawer from the queue card, the appointment and the chart: the type's service first, lines from the price list (branch price), a line in another currency with its converted amount and rate, discounts per line and per invoice (above the limit: permission and reason), totals with equivalents, deposit; states draft, issued, partly paid, paid, voided, offline provisional «م-», currency changed before a payment, a service with no branch price, read-only (`billing.view` only).
- `A06Pay` payment dialog: tender per currency with quick note buttons, live remainder in every enabled currency, change currency choice (one or several), rounding line or credit, «لا يكفي في الصندوق», rate override (permission, reason, bound); states exact, over, under, no rate, stale, rate changed while open (asks once), override refused out of bound, no open session, offline.
- `A06Installments`, `A06Refund`, `A06Void` dialogs (void with payments: refund or move to credit first), deposit with no invoice.
- `A06Balance` card in the chart: open invoices with equivalents, credit, installments due and «متأخر».
- `A06Drawer` «صندوقي»: none open (open with float per currency, online only), open (expected per currency hidden before counting from others), movements, expense (category, note, photo), safe deposit, float adjustment, blind count (by note or total), the difference, awaiting approval, closed with the Z report, offline (what still works).
- `A06Receipt` previews 58, 80 mm and A5 (online, offline «دون اتصال · سعر آخر مزامنة», reprint «نسخة», SYP display on, change in two currencies, credit), Z report A4 and 80 mm.
- Offline and after sync: A-05's banner and «بعد المزامنة» gain invoice and receipt remaps «م-12 ← 2026-000184» with reprint, and the double payment turned to credit.

### Checkpoint 2 — owner and accountant (owner approval)
`A06Sessions` «الصناديق» (sessions per branch, open/closed, «لم يُغلق», approvals with note, the day's close per currency, never netted); `A06RateAdmin` «أسعار الصرف» (history per currency and branch override, entry with one field and «سعر بيع مختلف», time today, ±10% confirmation, ×100 refusal «هل أدخلت السعر بالليرة القديمة؟», override maximum); `A06PriceList` «الأسعار والخدمات» (services, currency, price, active, branch prices, the appointment type's default service); `A06Settings` «إعدادات الفوترة» (currencies per branch, cash units, base currency with its lock and reason, SYP display, stale hours, limits, close threshold, expense categories); `A06Commission` «عمولة الأطباء» (rule per doctor, effective from, lab-cost deduction). Every screen: empty, loading, error, read-only (support), permission-denied.

### Analysis (both checkpoints; Arabic board for the owner, English in the repository)
1. **Screen-to-API contract** `docs/specs/billing/A-06-screen-contract.md` in the A-05 form: each screen and state → route, request and response fields (amounts as minor-unit strings and rates as decimal strings, never JSON numbers for money), every error and status and the screen's behaviour, permission, owning slice A-06-02 to A-06-08. The offline billing commands get their own table on A-05's outbox (command type, payload, result, remap, conflict code). The print data (receipt, Z report) is listed field by field. No name, phone, file number or line text in a URL, log or audit row.
2. **Existing API met by these screens** (A-05 board and offline snapshot/commands, A-04 appointment types, A-03 chart, settings cascade, team roles and toggles): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once, each with its source, what it adds, lines and slice; kept ones added to the spec as numbered criteria (from 34).
4. **The money core on the client**: whether the payment dialog computes the live remainder with the same pure package as the server (Claude's recommendation: one `@shifa/money` package used by both, the server's answer authoritative), for the owner to keep or change.
5. **Missing components** (candidates: money amount with equivalents, currency tender row with note buttons, rate card tile, blind count grid, receipt layout and Z report layout on the A-05 print frame, cash movement row) on their own sheets with every state (ADR-0046).

### Checkpoint 3 — re-plan
`/slice-plan` re-estimates A-06-02 to A-06-13 with the contract and the kept improvements; each slice file gains a "From A-06-01" section with its contract rows and components. The owner approves the final count before A-06-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,600 in the repository (contract ~1,100 with the offline command table and print fields, spec amendments ~250, slice and roadmap updates ~250).

## Stopped at
Research done (2026-12-11). Checkpoint 1, screen 1 «أسعار اليوم» approved (2026-12-11; the bulletin rate dropped); screen 2 «الفاتورة» approved (2026-12-11); screen 3 «الدفع» approved (2026-12-11); screen 4 «التقسيط والاسترداد والإلغاء» approved (2026-12-11); screen 5 «حساب المريض» approved (2026-12-11); screen 6 «صندوقي» approved (2026-12-11); screen 7 «الإيصال والفاتورة وتقرير Z» approved (2026-12-11); screen 8 «الفوترة دون اتصال وبعد المزامنة» approved (2026-12-11): checkpoint 1 complete. Checkpoint 2, screen 1 «الصناديق» approved (2026-12-11); screen 2 «أسعار الصرف» approved (2026-12-11); screen 3 «الأسعار والخدمات» approved (2026-12-11); screen 4 «إعدادات الفوترة» approved (2026-12-11); screen 5 «عمولة الأطباء» approved (2026-12-11): checkpoint 2 complete. Contract written (`docs/specs/billing/A-06-screen-contract.md`), spec amended (criteria 7, 9, 27 changed; 34–53 added; BIL-10 deferred in the domain doc), checkpoint 3 re-plan approved by the owner (2026-12-11): fifteen slices (A-06-04 → 04a and 04b, A-06-11 → 11a and 11b). Next: the PR.

## Research (before drawing, ADR-0053)
Repository: [RN-09 §1, §4, §5, §6, §8], `docs/domain/billing-multicurrency.md` (BIL-01 to BIL-36), the spec and OD-08, OD-09, OD-29. What it gives the drawings:
- **Clinic rates, not the bulletin.** The Central Bank's official rate (122) sits far below the street (~145 in early November); a clinic converting at the bulletin loses the gap on every pound payment, so the clinic's own rate is applied and the bulletin is shown for comparison only [RN-09 §1, §4].
- **Rates move within the day.** Merchants re-price morning and evening; bulletins take effect at 12:30 and skip days. Several rates a day, each with its time, and a visible age [RN-09 §1, §4].
- **The old-pound trap.** Popular rate sites still publish old-scale figures (14,525; 290), so a ×100 entry is the likeliest mistake [RN-09 §1, §4].
- **Notes.** New SYP: 10, 25, 50, 100, 200, 500, no coins, small notes scarce; TRY: 5 to 200 [RN-09 §1]. Hence the cash units SYP 10, TRY 5 (OD-09).
- **Receipt.** Every tender and change line with its rate, the rounding line, the balance or credit, a footer with the rates and their time; Lebanon required the rate on receipts [RN-09 §5, §8].
- **Drawer per currency**, never netted [RN-09 §6].

Own research (2026-12-11, web only), file by file as each screen is drawn:
- Rates late 2026: street 149.50/150 on 15 November against the bulletin's 121.50/122.50, +4% in two weeks [Enab Baladi, Nov 2026](https://english.enabbaladi.net/archives/2026/11/dollar-tops-150-syrian-pounds-expert-explains-why/); the bulletin is indicative, not binding on exchange companies [Shafaq](https://shafaq.com/en/Economy/Syria-s-Central-Bank-unifies-exchange-rate-bulletins); USD/TRY ~50.9 on 3 December [moneyexchangerate.org](https://moneyexchangerate.org/currencyexchange/usd/try). The slice's synthetic rates (145.25 and 41.80) are kept as the approved scenario; they are not market data.
- Rate boards show buy and sell together, prominently [UK BIS guidance](https://assets.publishing.service.gov.uk/media/5a74a63ded915d0e8bf1a048/12-1129-bis-guidance-for-foreign-exchange-providers.pdf); effective-dated rates valid until superseded [OPERA Cloud](https://docs.oracle.com/en/industries/hospitality/opera-cloud/24.2/ocsuh/t_admin_financial_cashiering_creating_currency_exchange_rates.htm); entry tolerance against the previous rate, confirm above one threshold and block above another [JD Edwards](https://docs.oracle.com/en/applications/jd-edwards/financials/9.2/eoamp/tolerance.html).
- TRY notes: new 5 and 50 TL notes issued 11 September 2026, 5 TL still the smallest [TCMB](https://www.tcmb.gov.tr/wps/wcm/connect/EN/TCMB%20EN/Main%20Menu/Banknotes/Banknotes%20in%20Circulation%20and%20Their%20Security%20Features); small new SYP notes scarce and small change waived informally [Enab Baladi, Jul 2026](https://english.enabbaladi.net/archives/2026/07/merchants-reject-old-syrian-pound-as-central-bank-remains-silent/); Aleppo prices quoted in old SYP, new SYP, USD and TRY side by side [MEF field report](https://www.meforum.org/mef-online/the-new-syrian-currency-observations-on-the-ground).
- Tender screens: no mainstream POS shows the remainder in three currencies at once; split foreign tender is add-on territory (Odoo apps) [Odoo app](https://apps.odoo.com/apps/modules/19.0/pos_nm_multicurrencies); change in the home currency with a toggle to another [Oracle MICROS](https://docs.oracle.com/cd/E67482_01/oscar/pdf/45/OnlineHelp_45/helpOnForeignCurEx.html); note buttons at or above the amount due, or all notes to add up, the same list feeding the count [Dynamics 365 Commerce](https://learn.microsoft.com/en-us/dynamics365/commerce/cash-denominations). Used for `A06Pay`.
- Blind close: expected hidden by permission [Square](https://squareup.com/help/us/en/article/8358-view-cash-drawer-reports), [Simphony](https://docs.oracle.com/en/industries/food-beverage/simphony/simcg/t_ecm_allow_view_blind_totals.htm); tolerance per tender (per currency for us) and manager approval after the allowed recounts [NCR Aloha](https://docs.ncrvoyix.com/restaurant/aloha-pos/implementing/drawer_reconciliation/implementing_drawer_reconciliation); a reason and comment on a mismatch [Xstore](https://docs.oracle.com/en/industries/retail/retail-xstore-point-of-service/21.0/rpxmg/close-cash-drawer.htm). Used for `A06Drawer`.
- Receipts: 80 mm prints 48 columns (42 on 512-dot heads), 58 mm 30–32 [Epson TM-T20II](https://www.manualslib.com/manual/896584/Epson-Tm-T20ii.html?page=22); Arabic in printer text mode breaks letter joining, so the page is printed as an image, as A-05's tickets [Code page 864](https://en.wikipedia.org/wiki/Code_page_864). Used for `A06Receipt`.
- Installments: down payment and charge count recalculated both ways, past-due plans highlighted and filtered, «Due today» and «Total balance» boxes [Dentrix Ascend](https://learn.dentrixascend.com/future-due-payment-plans/); «Accumulated due» and «Due now» [Open Dental](https://opendental.com/manual/paymentplandynamic.html). Used for `A06Installments` and `A06Balance`.
- Offline: pending marks, a per-sale cap and close-of-day blocked offline [Square](https://squareup.com/help/us/en/article/7775-process-offline-payments-faq); an open session keeps selling, a new one cannot open offline, duplicate uploads seen on reconnect [Odoo forum](https://www.odoo.com/forum/help-1/order-made-to-db-stacks-when-system-is-offline-and-reupload-duplicate-orders-to-db-206699). Matches criterion 27 and A-05's idempotent outbox.
- Thin, decided by drawing: how Syrian clinics set rates today (fixed per week or live); exchange-shop spreads in Azaz; no vendor documents a separate offline receipt series.

## Checkpoint 1 (reception and cashier)
### What is drawn: «أسعار اليوم» (screen 1 of 8)
"Shifa Screens · Clinic web", page "Proposals", below the A-05 rows (from y 93500): `A06Rates` (desktop 1440 with its state panel; place, person and state chosen there), `A06RatesTablet` (1024), the proposed component's source `A06RateCard` and its sheet `A06SheetRateCard`. Layout from tokens in `a06/a06.css` on top of `a02`–`a05`. Data: «مجمع النجار الطبي», فرع الشهباء (SYP, TRY, USD) and فرع اعزاز (TRY, USD), base USD; 1 USD = 145.25 SYP receive / 144.50 give, 41.80 TRY; people سمر قدور (reception, no rate key), غادة السيد (accountant, `billing.rates.manage`), دعم شفاء (support).
- Two places. On «الدور اليوم» a one-line strip above the doctors' cards (each enabled currency against the dollar, its time and author, «التفاصيل»); amber when old, brick when there is no rate today. On the new «الحسابات» home the full card: a tile per non-base enabled currency (the rate large, «نقبض بـ» and «نعطي الباقي بـ» when split, time and author, a rate starting later today, «سعر الفرع»), the cross rate, «تحويل سريع», and for the accountant «تعديل الأسعار» (checkpoint 2's `A06RateAdmin`). Beside it «صندوقي» (state, receipts today, last receipt; no amounts) and «بانتظار الدفع اليوم» (today's issued invoices not fully paid, amount in the invoice currency and today's equivalents, «دفع»).
- States (12): fresh 10:40; a rate starting 12:30 entered in advance (with today's rates in order for the accountant); a new rate now 12:31 (toast); old 17:20; no rate today 08:40 (yesterday's rate struck through, foreign tenders blocked, the dollar still works; reception told to ask accounts, the accountant offered «أدخل سعر اليوم»); no rate for 3 days; offline (last synced rate used, its time printed on receipts, entry needs the connection); offline with no rate today; فرع اعزاز with its own TRY rate; quick convert 1,500 ل.س; loading; error. Each for reception, accountant and support, light and dark, desktop and tablet.

### Design system check
- Shifa Design System found by name, README read; the canvas copy is current (`1796125039-967c`), no refresh needed.
- Real components: Button, IconButton, Menu, Avatar, Badge, Callout, PageBanner (offline, support), EmptyState, Skeleton, Toast, NumberInput, Select, RecordList, Icon; A-05's QueueCard (its source) on the board.
- Static check of every A-06 file and `a06/a06.css`: 0 literal colours, 0 unknown `--shifa-` names, no literal lengths except the 358 px sheet specimen; tags balanced and every template value defined. Rendering in the browser pane was stopped by the site's bot check; the owner's review in Play is the render check for this screen.

### Spec gaps (drawn; answers go into the spec after approval)
1. **The billing home** (the spec names "the billing home" without content): a nav item «الحسابات» (`billing.view`) with today's rates, «صندوقي» and «بانتظار الدفع اليوم».
2. **Where reception sees rates:** a one-line strip on «الدور اليوم», not the full card, so the board keeps its space; «التفاصيل» opens «الحسابات».
3. **«لا سعر اليوم» and «قديم» are two states** (criterion 7): with the default 24 h a rate is old only when it is also from before today, so the drawing separates them: no rate since the branch day began blocks foreign tenders and shows the last rate struck through; old (past the clinic's hours, still today) warns and lets payment go on. The base currency always works. Reception is told to ask accounts; the rate key holder gets «أدخل سعر اليوم».
4. **Offline with no rate today:** foreign tenders stay blocked offline (an override needs the connection, criterion 27); with a rate today the last synced one is used and its time shown.
5. **The base currency has no tile:** the card names it («العملة الأساسية: دولار أمريكي»).
6. **A rate later today** (criterion 6, edge case) shows on its tile as «يبدأ 12:30» and is not used before then.
7. **A branch override** is marked «سعر الفرع» with the clinic's rate beside it; a branch shows only its enabled currencies (Azaz: TRY).

### Improvements (each kept, dropped or changed by the owner; estimates are hand-written lines)
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 1 | Cross rate «1 ل.ت ≈ 3.47 ل.س» through the dollar on the card | [RN-09 §1] (prices quoted in several currencies), [MEF field report] | none (client, `@shifa/money`) · RateCard · «الحسابات» | ~20 | A-06-09 |
| 2 | «تحويل سريع»: one amount shown in every enabled currency at receive rates, for information | [RN-09 §1] («in which currency?» before «how much?») | none (client) · RateCard · «الحسابات» | ~140 | A-06-09, A-06-10 |
| 3 | «سعر جديد» toast on every reception screen when a rate is entered, through A-05's realtime channel | own; [RN-09 §1] (intraday moves) | signal `billing.rates` · none · board, «الحسابات» | ~120 | A-06-03, A-06-10 |
| 4 | Stale default 8 hours (one working shift) instead of 24, so «قديم» can show on the same day | [RN-09 §1, §4] (re-pricing morning and evening) | settings default · none · none | ~5 | A-06-02 |

Considered and not recommended (not drawn): a market feed (BIL-11, later); a rate per doctor or service (no source asks for it).

### Owner review, «أسعار اليوم» (2026-12-11, first pass)
- **The Central Bank rate is removed** from every screen (owner's decision): no bulletin line on the tiles, no «بلا مرجع المركزي» state. This drops criterion 9 (BIL-10) from Release 1 screens; the spec and the domain doc are amended at checkpoint 3, and the contract carries no reference-rate field.
- **Number order fixed** (the owner found «1 $ = 145.25» reading backwards in the strip). Every mixed run of digits, symbols and Arabic was checked and rewritten so no symbol or digit sits beside Arabic in an ambiguous place: the strip now reads «أسعار اليوم · لكل دولار: 145.25 ل.س · 41.80 ل.ت»; the cross rate «الليرة التركية عبر الدولار ≈ 3.47 ل.س» (only the number is a left-to-right run); «$» replaced by «دولار» in amounts (due list, equivalents); the rate history as «نقبض 145.25، نعطي 144.50» instead of «145.25 / 144.50»; times followed by a colon reworded («من الساعة 12:30»). Rule for every later A-06 board: only the number (and its grouping) is a left-to-right run; currency names and symbols are Arabic words beside it, never «$» or «=».
- Second pass (2026-12-11): everything else kept as drawn: gaps 1–7, improvements 1–4 and RateCard (with the Icon change). «أسعار اليوم» approved.

### Owner review, «الفاتورة» (2026-12-11)
- Kept as drawn: gaps 8–13 and improvements 5–7. «الفاتورة» approved.

### Missing components (proposed; sheet `A06SheetRateCard`, source `A06RateCard`)
1. **RateCard** «بطاقة أسعار اليوم»: the card (head with branch, base and age; a tile per currency with receive and give, time and author, the next rate, branch rate; a message for old, none and offline; the cross rate and «تحويل سريع») and the strip. States: fresh, next, old, none, offline, branch rate, convert; light and dark; Arabic and English; comfortable and compact; 358 px. Estimate ~450 lines (component, stories, tests, screenshots) in A-06-09.

### Component changes (proposed)
1. **Icon:** the set has no money glyph, so «الحسابات» borrows `archive`; add Solar Broken `wallet-money` (nav) and `banknote` (tenders, drawer) to the curated set. ~20 lines in A-06-09.

### What is drawn: «الفاتورة» (screen 2 of 8)
- Boards `A06Invoice` (desktop 1440 with the state panel) and `A06InvoiceTablet` (1024) on page "Proposals". The drawer (a03's wide form drawer, widened) opens over the screen it came from: the queue card (A-05), the appointment detail (A-04) or the chart (A-03); the panel switches the origin.
- Body: lines (name, pricing source, conversion line for a line priced in another currency, a line menu for line discount or removal); «أضف خدمة» (Combobox over the price list) and the doctor's frequent services; invoice currency with «تغيير العملة»; invoice discount (amount or percentage, reason above the limit); totals with today's equivalents; payments and planned installments after issue. Footer: «حفظ مسودة», «إصدار دون دفع», «إصدار ودفع» (primary); after issue «دفع» and «المزيد» (print A5, void).
- States (19): opened with the appointment type's service; two lines with a USD-priced line in an SYP invoice; a service with no branch price; discount within the limit; above the limit as reception (blocked) and as the accountant (reason); currency changed to USD; currency locked by a deposit; patient credit; earlier open balance; issued; partly paid with a planned installment (USD debt); paid (with change and a rounding difference); voided; offline with a provisional number; no open cash session; doctor read-only; changed on another device; loading. Light and dark, desktop and tablet.
- Every amount follows the number-order rule above: only the number is a left-to-right run, currency names are Arabic words, rates read «سعر القبض 145.25 ل.س لكل دولار».

### Spec gaps, «الفاتورة» (drawn; answers go into the spec after approval)
8. **The linked service is removable.** Criterion 11 adds the appointment type's service first; drawn as an ordinary line («من نوع الموعد») the user may remove or discount.
9. **No branch price.** Criterion 10 allows a branch price but says nothing when a service has none: drawn as the clinic price with a «لا سعر خاص بالفرع» badge.
10. **Discount above the limit without the permission.** Criterion 12 needs `billing.discount.above_limit`; drawn for reception as an inline error, the issue buttons disabled and a message to ask accounts or the owner. With the permission a reason is required from a short list (حالة إنسانية، قريب أو موظف، تصحيح سعر، سبب آخر), so the audit row (criterion 33) carries a code, not free text.
11. **Earlier open balance.** Allocation is criterion 18 (BIL-32/33) but the invoice says nothing: drawn as a warning with the old invoice, and «إصدار ودفع» offers both amounts, oldest first.
12. **Changing the invoice currency.** Criterion 11 allows it while no payment exists; drawn as «تغيير العملة» converting every line at the current receive rate, with a message; a deposit counts as a payment and locks it, with the reason shown.
13. **Provisional numbers read «فاتورة مؤقتة 12», not «م-12».** In right-to-left text «م-12» shows as «12-م»; criterion 27's prefix becomes a word. Printed receipts follow the same wording (screen 7).

### Improvements, «الفاتورة»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 5 | Equivalents under every total («يعادل الآن 15.33 دولار · 640.67 ل.ت · بأسعار الساعة 09:05») and the time of the rates used | criterion 14; [RN-09 §1] | none (computed on the screen from the rates already loaded) | ~20 | A-06-11a |
| 6 | The doctor's four most frequent services as one-tap chips under «أضف خدمة» | own; [RN-09 §6] (reception speed at peak) | one query (last 30 days, per doctor) · chips in the drawer | ~60 | A-06-04a, A-06-11a |
| 7 | «تغيّرت على جهاز آخر»: a draft edited or issued on another device is not overwritten; the drawer offers the current version | own (two reception desks per branch) | a version column and a 409 on save · one state | ~40 | A-06-04b, A-06-11a |

### What is drawn: «الدفع» (screen 3 of 8)
- Boards `A06Pay` (desktop 1440 with the state panel) and `A06PayTablet` (1024); proposed component `A06TenderRow` with sheet `A06SheetTenderRow`. A wide dialog over «الدور اليوم», opened from «إصدار ودفع» or «دفع» on the invoice. Worked example: invoice 2,226.25 SYP; USD received at 145.25 and given at 144.50; TRY 41.80 per USD; cash units SYP 10, USD 1, TRY 5.
- Left: one TenderRow per enabled currency (name and receive rate, amount, note buttons and «كاملًا», equivalent in the invoice currency); «تحويل / محفظة». Right: due and received, what remains in all three currencies, the change box (currency choice, each change line with how it was worked out, drawer warning), the residue choice. Footer: «قبض وطباعة الإيصال».
- States (16): empty; exact with a rounding residue; 10 USD and 800 SYP with change in SYP; 20 USD with change in USD and the remainder in SYP; not enough USD in the drawer; part payment; patient credit; deposit on a draft; transfer or wallet; no rate today; another rate for this payment (accounts); stale rate; a new rate while the dialog is open; offline; save failed; saved (change to hand back, shown large). Light and dark, desktop and tablet.

### Spec gaps, «الدفع»
14. **No rate today blocks which tenders?** Criterion 7 says «foreign-currency tenders»; drawn as: the invoice's own currency is taken, the others are blocked until a rate exists or accounts use another rate (criterion 8).
15. **How change is worked out.** Criterion 16 converts change «at give rates»; drawn as: the surplus is counted in the invoice currency; change in that currency needs no rate; change in another currency converts at its give rate; «دولار والكسر بالليرة» gives whole dollars and the rest in SYP. Each change line says how it was reached.
16. **Rounding or credit.** Criterion 16 lets the patient choose; drawn as a two-option choice under the change, default «فرق تقريب للعيادة».
17. **Credit in another currency.** Criterion 18 holds credit in the base currency «without re-conversion»; on an SYP invoice it must still be converted, so it is drawn at today's receive rate, with the date it was taken.
18. **Transfer or wallet (criterion 21).** Drawn as its own row in SYP with a reference, no cash rounding; it is not cash, so it does not count in the drawer's expected cash (screen 6 shows it apart).
19. **A new rate while the dialog is open.** Screen 1 promised «asks once»; drawn as a recalculation at the new rate with a message, and the save button names it («قبض بالسعر الجديد»).
20. **Save failed.** Nothing is recorded; the message says not to hand back change yet; retry, or save on this device offline (criterion 27).

### Improvements, «الدفع»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 8 | What remains shown live in all three currencies, not only after an under-payment | criterion 16; [web research §1] (no mainstream POS shows it, a design opportunity) | none (computed on the screen) | ~30 | A-06-11a |
| 9 | Note buttons per currency and «كاملًا» (the due amount rounded up to the cash unit) | [web research §1] (Dynamics 365 quick cash), [web research §3] (notes in circulation) | note lists per currency in the cash-unit settings · TenderRow | ~40 | A-06-02, A-06-11a |
| 10 | After saving, the change to hand back shown large («أعطِ المريضة الآن 30 ل.س») with the receipt number | own (cashier error at peak) | none | ~20 | A-06-11a |

### Owner review, «الدفع» (2026-12-11)
- Kept as drawn: gaps 14–20, improvements 8–10 and TenderRow. «الدفع» approved.

### Missing components, «الدفع»
2. **TenderRow** «سطر القبض»: name and receive rate, amount (NumberInput with the currency's step), note buttons and «كاملًا», equivalent in the invoice currency; states empty, filled, blocked (no rate), another rate (accounts: rate and reason), transfer with reference; light and dark, 358 px. Sheet `A06SheetTenderRow`, source `A06TenderRow`. ~180 lines in A-06-09.

### What is drawn: «التقسيط والاسترداد والإلغاء» (screen 4 of 8)
- Boards `A06Plan` (desktop 1440 with the state panel) and `A06PlanTablet` (1024): three dialogs opened from the invoice drawer's footer and «المزيد».
- **Installment plan** (criterion 19): a down payment and dated installments in the invoice currency, written by hand (DatePicker and NumberInput per row), a live check that they add up to what is left. States: new plan for a 400 USD implant; the rows short of the total; a plan with an overdue installment («متأخر 9 أيام», no penalty); editing after a payment (paid rows locked).
- **Refund** (criterion 20): reason, cash now or patient credit, one line per original tender currency with what was received and given back. States: full refund (10 USD and 770 SYP); one line refunded (730 SYP); kept as credit; not enough USD in the drawer; reception without `billing.refund`.
- **Void** (criterion 13): reason from a short list, an optional note that warns against names and numbers, «فتح فاتورة جديدة بنفس البنود». States: issued and unpaid; with payments (refund or keep as credit first); offline (refused); reception without `billing.void`.

### Spec gaps, «التقسيط والاسترداد والإلغاء»
21. **A plan must add up.** Criterion 19 does not say; drawn as: the down payment and installments must equal what is left, or saving is refused with the difference shown. «حفظ وقبض الدفعة الأولى» opens the payment dialog for the down payment. Editing changes only unpaid rows and is audited.
22. **Refund cap and currencies.** Criterion 20 caps by «what was paid in base terms»; drawn as what the patient actually paid net of change (10 USD and 770 SYP, 15.30 USD), so the clinic's rounding residue is not refunded twice. Lines default to the original currencies and may be changed.
23. **Refund as credit.** Criterion 20 says nothing about it; drawn as a choice «نقدًا الآن» or «رصيد دائن للمريضة» (criterion 18 credit, base currency).
24. **Refund the drawer cannot cover.** As criterion 17 for change: a warning, and the dollars offered in SYP at the give rate, rounded.
25. **Void with payments, one flow.** Criterion 13 and the edge case require refund or credit first; drawn as two buttons that run that step and then the void.
26. **Void reasons as codes.** The reason is a short list (خدمة خاطئة، مريض خاطئ، طبيب خاطئ، فاتورة مكررة، سبب آخر); the note is optional and warns against personal data, so the audit row (criterion 33) holds no names or amounts.

### Improvements, «التقسيط والاسترداد والإلغاء»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 11 | «توزيع الباقي بالتساوي شهريًا»: fills the rows from the down payment, then edited by hand | [web research §6] (dental payment plans) | none (on the screen) | ~30 | A-06-11b |
| 12 | After a void, «فتح فاتورة جديدة بنفس البنود» (checked by default) | own (most voids are a wrong line or doctor) | copy of lines on the void call | ~25 | A-06-04b, A-06-11b |
| 13 | The plan view with each installment's state (مقبوضة، متأخر، قادم) and «طباعة الجدول» for the patient | [web research §6] | print template A5 | ~60 | A-06-07, A-06-11b |

### Owner review, «التقسيط والاسترداد والإلغاء» (2026-12-11)
- Kept as drawn: gaps 21–26 and improvements 11–13. Approved.

### What is drawn: «حساب المريض» (screen 5 of 8)
- Boards `A06Balance` (desktop 1440 with the state panel) and `A06BalanceTablet` (1024): the patient's chart (A-03 record header) with the balance card in the side column, the open invoices (RecordList) and the movements (DataTable) in the main column.
- The card: what the patient owes per currency (each with today's equivalents), credit, the installment plan's next or overdue installment, «دفع الكل، الأقدم أولًا», «عربون أو رصيد».
- States (10): owes in USD and SYP; an overdue installment; credit only; owes and has credit; nothing owed; no invoices ever; doctor (own patients, read only); offline (last sync); loading; error. Light and dark, desktop and tablet.

### Spec gaps, «حساب المريض»
27. **Deposit with no invoice, from where?** Criterion 18 allows it; drawn as «عربون أو رصيد» on the balance card, opening the payment dialog in deposit mode with no invoice.
28. **Paying several invoices at once.** The spec pays one invoice at a time; drawn as «دفع الكل، الأقدم أولًا», one receipt allocated oldest first (BIL-32/33 allocation), each invoice in its own currency.
29. **Who sees the card.** The permission table gives the doctor «own patients»; drawn read-only with no actions; support read-only in a support session.

### Improvements, «حساب المريض»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 14 | «الكل الآن نحو 205.16 دولار»: one approximate total in the base currency at today's rates, marked «للاطلاع» | criterion 14; [RN-09 §1] | none (computed from balances and rates) | ~15 | A-06-11b |
| 15 | «الحركات»: invoices, receipts, deposits, refunds and voids of the patient in one list, newest first | own; [web research §6] (patient ledger in dental systems) | one list endpoint (paged) | ~80 | A-06-07, A-06-11b |

### Owner review, «حساب المريض» (2026-12-11)
- Kept as drawn: gaps 27–29 and improvements 14–15. Approved.

### What is drawn: «صندوقي» (screen 6 of 8)
- Boards `A06Drawer` (desktop 1440 with the state panel) and `A06DrawerTablet` (1024): the cashier's own session page in «الحسابات», with a card per currency, the transfer and rounding totals apart, the movements table, and dialogs for opening, expense, safe deposit, the count, the result and the approval.
- Worked example: float 5,000 SYP, 50 USD, 500 TRY; SYP expected 6,990, counted 6,980 (−10, within 20); USD 70 and 70; TRY expected 2,200, counted 2,180 (−20, above 10) → approval.
- States (12): none open; opening with the float; open; expense; safe deposit; offline; counting (blind, SYP by notes); result with a difference above the limit; awaiting approval; the accountant's approval; closed with Z report print; a doctor without the cash key. Light and dark, desktop and tablet.

### Spec gaps, «صندوقي»
30. **Blind during the shift too.** Criterion 24 makes the close blind; if the cashier saw the expected balance all day the count would not be blind. Drawn: the cashier's cards show received, refunded, spent and deposited per currency, never «المتوقع»; accounts and the owner see it («الصناديق», checkpoint 2). The change warning (criterion 17) still uses it without showing the number.
31. **After the count.** Drawn: the count is saved before the expected and the difference appear and cannot then be edited; a difference above the limit sends the session to «بانتظار الموافقة», where it takes no payments; the approver may approve with a note or send it back for a recount.
32. **Transfer, wallet and rounding apart.** Non-cash tenders (gap 18) and the day's rounding total are shown under the cards and on the Z report, outside the cash count.
33. **Opening float.** Criterion 22 asks for a float per currency; drawn pre-filled from this cashier's last close in this branch (never another cashier's count), editable, with that source shown.

### Improvements, «صندوقي»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 16 | Count by notes for any currency (quantity per note, the sum filled in), optional | [web research §2] (Lightspeed cash counter, count largest to smallest), [web research §3] (notes in circulation) | note lists per currency (improvement 9) | ~50 | A-06-05, A-06-12 |
| 17 | The float pre-filled from the last close (gap 33) | [web research §2] | last close per member and branch | ~15 | A-06-05, A-06-12 |

### Owner review, «صندوقي» (2026-12-11)
- Kept as drawn: gaps 30–33 and improvements 16–17. Approved.

### What is drawn: «الإيصال والفاتورة وتقرير Z» (screen 7 of 8)
- Sheet `A06SheetReceipt` with the proposed component `A06Receipt` (source board): every printout at its printed width on a05's ticket paper (58 mm → 48 mm, 80 mm → 72 mm, A5, A4), ink on white in both themes.
- Printouts: receipt at 80 and 58 mm; reprint «نسخة»; offline with a provisional number and «دون اتصال · سعر آخر مزامنة 09:05»; part payment (what is left, its equivalents, the next installment); refund at 80 and 58 mm (reason, each currency returned); invoice at A5 with the installment plan; Z report at 80 mm and A4 (per-currency table, approver, rounding total, transfer outside cash).
- Every line follows the number-order rule; the footer prints the rates in effect and their time (criterion 31).

### Spec gaps, «الإيصال والفاتورة وتقرير Z»
34. **Arabic on thermal printers.** Criterion 31 says «same print path as A-05 tickets»; drawn and recommended as a raster image of the receipt, since text mode needs code pages and printer-side shaping that often break Arabic [web research §5]. To be confirmed against A-05's print path at checkpoint 3.
35. **What a part-payment receipt prints.** Criterion 31 says «the balance or credit»; drawn as what is left on the invoice in its currency, today's equivalents and the next installment date.
36. **Which documents at which size.** Drawn: receipt and refund at 58 or 80 mm (the branch's printer setting); the full invoice and the installment schedule at A5; the Z report at 80 mm and A4 (criterion 25).

### Improvements, «الإيصال والفاتورة وتقرير Z»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 18 | Receipt count on the Z report («عدد الإيصالات») | [web research §2] | one count in the close | ~5 | A-06-05, A-06-12 |

### Owner review, «الإيصال والفاتورة وتقرير Z» (2026-12-11)
- Kept as drawn: gaps 34–36, improvement 18 and Receipt. Approved.

### Missing components, «الإيصال والفاتورة وتقرير Z»
3. **Receipt** «الإيصال»: one print template for receipt, part payment, refund, invoice and Z report at 58 mm, 80 mm, A5 and A4, with copy and offline banners. Sheet `A06SheetReceipt`, source `A06Receipt`. ~220 lines in A-06-09.

### What is drawn: «الفوترة دون اتصال وبعد المزامنة» (screen 8 of 8)
- Boards `A06Sync` (desktop 1440 with the state panel) and `A06SyncTablet` (1024): A-05's «دون اتصال» and «بعد المزامنة» page extended with billing. Offline states of each billing screen are on their own boards (invoice, payment, drawer, receipt).
- States (4): offline (what billing does and does not do on this device, five changes waiting); syncing; after sync (numbers made final with reprint, an invoice paid from two devices, conflicts, a rate entered during the outage); after sync with nothing to review.
- Numbers read «الفاتورة المؤقتة 12 صارت 2026-000192», with no arrow, by the number-order rule.

### Spec gaps, «الفوترة دون اتصال وبعد المزامنة»
37. **Paid from two devices.** The edge case keeps both and turns the excess into credit; drawn as its own section with «استرداد الزيادة» and «تمّت المراجعة».
38. **Conflicts the spec does not name.** Drawn: an offline refund rejected because the receipt was already refunded on the server (the cash left the drawer twice, so the row points to «صندوقي»); a payment saved after the plan was changed online (allocated to the oldest installment). Both stay until reviewed.
39. **A rate entered during the outage.** Criterion 28 keeps the stored rate; drawn as an information row saying the receipts keep the rate they were printed with.

### Owner review, «الفوترة دون اتصال وبعد المزامنة» (2026-12-11)
- Kept as drawn: gaps 37–39. Approved. Checkpoint 1 complete: all eight reception and cashier screens approved.

## Checkpoint 2 (owner and accountant)
### What is drawn: «الصناديق» (screen 1 of 5)
- Boards `A06Sessions` (desktop 1440 with the state panel) and `A06SessionsTablet` (1024): «الحسابات / الصناديق» with a branch switch and a day picker; the day's close per currency (closed sessions' expected and counted, what open sessions hold now, safe deposits), the rounding and non-cash totals, and the day's sessions (cashier, hours, state, per-currency result or expected, receipt count) with approval, details or Z report.
- States (10): today with open, awaiting approval and closed sessions; approving a difference (the same approval as screen 6, from here); a session left open from yesterday («لم يُغلق»); a day all closed; فرع اعزاز (TRY and USD only); no sessions; support session read-only; reception without the permission; loading; error. Light and dark, desktop and tablet.

### Spec gaps, «الصناديق»
40. **The day's close per currency, with sessions still open.** Criterion 26 asks for «the day's close per currency»; drawn as closed sessions' expected, counted and difference, plus what open sessions hold now and the safe deposits, per currency, never netted; the badge says how many sessions are closed.
41. **A session left open past the day.** Criterion 26 marks it «لم يُغلق»; drawn: it takes no payments the next day (the cashier opens a new one only after closing it) and accounts can send a reminder. Who may force-close it is not in the spec; not drawn (proposed: nobody; the cashier counts).
42. **The approver is not the cashier.** Drawn: an accountant cannot approve the difference of their own session; the owner does.

### Owner review, «الصناديق» (2026-12-11)
- Kept as drawn: gaps 40–42 (no forced close). Approved.

### What is drawn: «أسعار الصرف» (screen 2 of 5)
- Boards `A06RateAdmin` (desktop 1440 with the state panel) and `A06RateAdminTablet` (1024): «الحسابات / أسعار الصرف» with a currency switch (SYP, TRY; USD is the base) and a scope (the clinic or a branch). Main column: the history (from, receive, give, change from the previous rate, where, by, note), append-only. Side column: «سعر جديد» (one field «نقبض», «سعر بيع مختلف» for «نعطي», «يبدأ» now or later today, note) and the guards read from «إعدادات الفوترة».
- States (14): history and entry; split give rate; starting later today; over 10% (confirmation with a reason); about ×100 (refused, «هل أدخلت السعر بالليرة القديمة؟»); give above receive (refused); Turkish lira; a branch rate for فرع اعزاز; the first rate ever; offline (entry needs the connection); support read-only; reception without the permission; loading; error. No bulletin rate (owner's decision on screen 1).

### Spec gaps, «أسعار الصرف»
43. **A reason for a large change.** Criterion 7 asks for confirmation over ±10%; drawn: the confirmation also asks for a short reason, saved on the rate row (criterion 5's optional reason becomes required here).
44. **The first rate.** No previous rate means no ±10% or ×100 check; drawn with a message, and until it exists only the invoice currency is taken (gap 14).
45. **Ending a branch rate.** Criterion 5 allows a branch override but not how it ends; drawn as «العودة إلى سعر العيادة», an appended row, nothing deleted.
46. **Rate entry is online only.** Criterion 27 says so; drawn as read-only with the reason.

### Improvements, «أسعار الصرف»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 19 | The change from the previous rate on every history row («ارتفع 0.52 بالمئة») and the note shown | [web research §4] (rate boards) | computed in the list endpoint | ~25 | A-06-03, A-06-10 |

### Owner review, «أسعار الصرف» (2026-12-11)
- Kept as drawn: gaps 43–46, improvement 19. Approved.

### What is drawn: «الأسعار والخدمات» (screen 3 of 5)
- Boards `A06PriceList` (desktop 1440 with the state panel) and `A06PriceListTablet` (1024): «الحسابات / الأسعار والخدمات» with search (name or code), a filter (all, active, inactive) and «خدمة جديدة». Main column: the services (name, code, currency, price, branch price, appointment types, state). Side column: the service form (name, optional code, currency, price, a price per branch in the service's currency, the appointment types that start with it, active) and its price changes.
- States (14): list with a service open; a branch price for فرع اعزاز; a price change; a currency change; a new service; a duplicate name; deactivating a used service; search with no result; no services yet; offline (editing needs the connection); support read-only; accountant without the permission (`billing.setup.manage` is the owner's); loading; error.
- The appointment-type link (SCH-05) is edited here from the service side, with the multi-select `MultiCombobox` from `@shifa/ui`.

### Spec gaps, «الأسعار والخدمات»
47. **A price change and open invoices.** Criterion 10 is silent; drawn: a new price applies to new invoices; issued invoices keep their price, and today's drafts keep theirs until a line is edited (the form says how many).
48. **A used service is never deleted.** Drawn: only deactivated; it leaves new invoices and stays on old ones.
49. **The branch price's currency.** Drawn: always the service's own currency, so a service has one pricing currency (a branch wanting another currency needs its own service).
50. **A currency change is not converted.** Drawn: changing a service's currency empties the price and asks for a new one; branch prices are cleared with it.
51. **Unique names.** Drawn: a duplicate active name is refused, pointing at the existing service; codes are optional and unique when given.
52. **One service per appointment type.** SCH-05 names «a default service»; drawn as several types per service, one service per type (choosing a type already linked moves it, with a note in the contract).

### Improvements, «الأسعار والخدمات»
| # | Improvement | Source | Adds (API · component · screens) | Lines | Slices |
|---|---|---|---|---|---|
| 20 | A service's price changes listed under its form (date, who, from and to) | the append-only rate history (criterion 5), applied to prices | a price-history read on the service | ~40 | A-06-04a, A-06-10 |

### Owner review, «الأسعار والخدمات» (2026-12-11)
- Kept as drawn: gaps 47–52, improvement 20. Approved.

### What is drawn: «إعدادات الفوترة» (screen 4 of 5)
- Boards `A06Settings` (desktop 1440 with the state panel) and `A06SettingsTablet` (1024): «الحسابات / إعدادات الفوترة», one page saved at once. Main column: currencies per branch (switches), cash unit per currency (rounding: nearest, ties in the patient's favour), expense categories (`EditableList`, archived not deleted). Side column: base currency with its lock and reason, «عرض بالليرة السورية», limits (stale hours 8 by improvement 4, rate-change confirmation 10%, override maximum 3%, discount limit 10%, close threshold two cash units per currency, shown in each currency).
- States (13): settings with the base locked; a new clinic (base changeable); changing the base (confirmation with a reason); unsaved changes; turning off a branch's last currency (refused); turning off a currency held in open sessions (refused); a cash unit change; an override maximum out of bound; offline; support read-only; accountant without the permission; loading; error.
- Stale hours read 8 (improvement 4, approved on screen 1) on this board and on «أسعار الصرف»'s guard card; a slip on both boards showing 24 was corrected after approval and the owner told.

### Spec gaps, «إعدادات الفوترة»
53. **The ±10% confirmation is a setting.** Criterion 7 fixes it at 10%; drawn as a clinic limit with 10% as the default, so «أسعار الصرف» reads its guards from one place.
54. **A bound on the override maximum.** Criterion 8 has a default of 3% and no ceiling; drawn: at most 10%, beyond that a new rate is entered.
55. **Turning off a currency in use.** Criterion 1 is silent; drawn: refused while an open session holds that currency in the branch; open invoices in it stay and are paid in another currency.
56. **A cash unit change.** Criterion 2 is silent on its reach; drawn: applies to receipts from the save; past receipts and closes keep their unit, and the close threshold in each currency follows it.
57. **Changing the base before the first posting.** Criterion 3 allows it; drawn with a confirmation and a reason; rates entered against the old base are not converted and are entered again.
58. **Expense categories are archived, not deleted** (EditableList), so past expenses keep their category.

### Owner review, «إعدادات الفوترة» (2026-12-11)
- Kept as drawn: gaps 53–58. Approved.

### What is drawn: «عمولة الأطباء» (screen 5 of 5)
- Boards `A06Commission` (desktop 1440 with the state panel) and `A06CommissionTablet` (1024): «الحسابات / عمولة الأطباء». Main column: the doctors with their current rule (percentage, effective from, lab-cost deduction) and «بلا قاعدة». Side column: a new rule (percentage of collections, effective from, lab cost: not deducted, deducted in full, or a part), a worked example on 1,000.00 USD collected, and the earlier rules (never deleted; a newer date replaces them).
- States (13): list with a rule open; a doctor with no rule; full lab-cost deduction; partial deduction; a rule starting next month; a date before this month (refused); a percentage over 100 (refused); no doctors; offline; support read-only; accountant without the permission; loading; error. The statement and payout are A-12.

### Spec gaps, «عمولة الأطباء»
59. **A doctor with no rule.** Criterion 29 gives no preset value; drawn: collections on their services are counted from the day they joined and their share is zero until a rule exists; the list and a callout flag it.
60. **How far back a rule may start.** Drawn: from the first day of the current month or later (an earlier month may already be in a statement, A-12); a new doctor's first rule may start on the day they joined.
61. **Where the lab cost comes from.** Criterion 29 names the deduction but not the source; drawn as a cost per invoice line (proposed: entered with the line by reception or the accountant, A-06-04b and A-06-07), deducted from collections before the percentage.
62. **What «collections» means.** Drawn: money actually received on the doctor's services after refunds, through criterion 30's allocation, never invoiced amounts.

### Owner review, «عمولة الأطباء» (2026-12-11)
- Kept as drawn: gaps 59–62, including the lab cost per invoice line (gap 61). Approved. Checkpoint 2 complete: all five owner and accountant screens approved.

## Checkpoint 3 (re-plan, approved 2026-12-11)
- Every API and UI slice file gained a "From A-06-01" section (contract rows, criteria, components) and a new estimate. A-06-03 drops the reference rate (criterion 9 removed).
- Two slices went over the ~4,000-line budget with the contract and kept improvements: A-06-04 (~5,000) and A-06-11 (~5,100). The owner chose to split both (2026-12-11): A-06-04a price list (~1,900) and A-06-04b invoices (~3,100); A-06-11a invoice and payment UI (~3,300) and A-06-11b installments, refunds and balance UI (~1,800). Fifteen slices, ~47,800 lines (roadmap).
- Components cut from the candidate list: money amount with equivalents, blind count grid and cash movement row were drawn with existing components, so A-06-09 builds RateCard, TenderRow, Receipt and two icons (~1,300).
- Analysis 4 (the money core on the client): the contract records the recommendation, one `@shifa/money` package used by the server and the payment dialog with the server authoritative, for the owner to confirm (asked in the report closing this slice).
- Not drawn, added in the contract with a drawn row's shape: the offline conflict `invoice_voided_online` (a payment kept as credit); told to the owner.
- Gap 34 (raster print) is confirmed against A-05's ticket print path in A-06-12 before coding, not at this checkpoint; criterion 47 is changed there if the ticket path differs.
- Reviewer (2026-12-11): three blocking findings fixed (the spec's blind-close sentence, `session_past_day` for a session open past its day, money fields with a currency) and the non-blocking ones fixed in the contract, spec, domain doc, OD-09 and slice files, except the blind-close amounts before the count, left to A-06-05's security review with the owner.
- A slip found while writing the contract: «إعدادات الفوترة» and «أسعار الصرف» showed stale hours 24 after improvement 4 (8 hours) was approved; both boards corrected and republished (2026-12-11), owner told.

## Evidence
- `verify` (full): docs only, CI runs `verify docs`; the local `pnpm verify` summary is in the PR
- Screenshots / recordings: the Play boards on "Shifa Screens · Clinic web", page "Proposals" (https://claude.ai/artifact/6ZNnydkGdhKNhnEs7TeCmv); rendering in the browser pane was stopped by the site's bot check, so the owner's review in Play was the render check for every screen
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
Start in a fresh session with this file, the spec and `docs/slices/A-05-01-design-and-screen-contract.md` as the model. Draw checkpoint 1 one screen at a time and stop for the owner after each.
