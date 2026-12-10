# Spec A-06: billing in three currencies — rates, prices, invoices, mixed payments, cash sessions, daily close

Status: Draft, awaiting the owner's approval · Date: 2026-12-10 · Risk tier: T0 (money, tenancy/RLS, permissions, audit, migrations, offline sync) · Owner: product owner
Builds on [A-03](../patients/A-03-patients.md), [A-04](../scheduling/A-04-appointments.md) and [A-05](../scheduling/A-05-queue-and-reception-day.md) (order: OD-75). Decisions: ADR-0018 (TRY rounding default replaced by OD-09), ADR-0031, ADR-0047, ADR-0053; OD-08, OD-09, OD-29, OD-170. Domain: [billing-multicurrency](../../domain/billing-multicurrency.md). Screens: inventory below; drawn in the design slice before the API (ADR-0047).

## Goal
Reception charges a patient for today's visit from the clinic's price list, in the currency each service is priced in, and takes cash in any mix of new Syrian pounds, Turkish lira and US dollars on one receipt, with change in the currency the drawer has and one honest rounding line. Rates are the clinic's own, entered by hand several times a day, kept with their history and guarded against old-pound mistakes. Each cashier runs their own drawer per currency and closes it blind at the end of the day; the owner sees the difference per currency, never netted. Balances, deposits and installments stay in the invoice currency, so a falling pound never erodes what a patient owes. Offline, reception keeps selling and refunding at the last synced rate (OD-29). Commission statements and finance reports are A-12; this spec stores what they need.

Requirements: BIL-01 to BIL-31; BIL-32 and BIL-33 (rules and allocation; the statement BIL-34 in A-12); BIL-35 (closed by OD-08); BIL-36 daily cash close only (the other reports A-12); SCH-05 (an appointment type's service); SCH-31 (offline cash); PLT-03 (price lists and cash boxes per branch).

## User stories
- Receptionist → «ريم أحمد» leaves the room → «فاتورة» on her queue card → the visit type's service «معاينة» is already on it at 1,500 ل.س → «دفع».
- Receptionist → an implant priced in USD 400 → the patient hands over 200 USD + 4,000 TRY + 18,000 SYP → the screen shows the remainder in all three currencies as each note is entered → change «450 ل.س», rounding 2.6 SYP → the receipt prints each line with its rate.
- Receptionist → the patient can pay only half → the invoice stays «مدفوعة جزئيًا», balance 200 USD → next month the patient pays the second installment at that day's rate.
- Accountant → 9:05 → «أسعار اليوم» → types 145.25 for USD in SYP → saved for receive and give; later splits give to 144.50.
- Receptionist → end of the day → «إغلاق الصندوق» → counts each currency before seeing what is expected → a TRY difference of −20 goes to the owner for approval.
- Receptionist → the internet drops → takes a payment in SYP and TRY → the receipt prints «دون اتصال · سعر آخر مزامنة 09:05» → it syncs when the connection returns.

## Acceptance criteria
Currencies and base (BIL-02 to BIL-05; OD-09)
1. Each branch has SYP, TRY and USD, all enabled by default; the owner turns off the ones a branch does not use (at least one stays on). SYP is labelled «ليرة سورية جديدة».
2. Each currency has a cash unit and a rounding mode per clinic: defaults SYP 10, TRY 5, USD 1, nearest with ties in the patient's favour; the owner may change the unit (e.g. SYP 50).
3. The clinic's base currency is USD by default; the owner may change it until the first financial posting (an invoice, receipt or cash movement), after which it is locked and the screen says why.
4. «عرض بالليرة السورية» (BIL-31) is a clinic setting, off by default: when on, prices, invoices and receipts show SYP first with the pricing currency second; accounting is unchanged.

Exchange rates (BIL-06 to BIL-10; OD-09)
5. A rate is entered per non-base enabled currency against the base, per clinic, with an optional branch override. One field fills both receive and give; «سعر بيع مختلف» splits them; the give rate may not be above the receive rate (both in currency units per base unit), so change never costs the clinic. Each row stores effective time (now or a time today), author, source `manual` and an optional reason; rows are append-only.
6. The current rate is the latest whose effective time is not in the future; several per day are allowed. Cross rates (TRY ↔ SYP) go through the base at full precision.
7. Guards: a rate older than 24 h (clinic setting) shows «السعر قديم» everywhere it is used; with no rate since the branch day began, foreign-currency tenders are blocked unless a rate override is used (criterion 8); a change over ±10% from the previous rate asks for confirmation; a value about ×100 or ÷100 of the previous one is refused with «هل أدخلت السعر بالليرة القديمة؟».
8. A single payment may use another rate with `billing.rates.override`, a reason and a deviation within the clinic's maximum (default ±3%); audited with both rates.
9. The CBS bulletin rate is shown next to the clinic's rate for comparison when a platform reference exists; never applied (BIL-10; no feed is built here, a super admin may enter it).

Prices and invoices (BIL-12 to BIL-17; SCH-05)
10. The clinic price list holds services (name, optional code, currency, price, active); an item may have a different price per branch. An appointment type may name a default service (SCH-05).
11. An invoice belongs to one chart, branch and doctor, optionally to today's appointment or queue entry; reception opens it from the queue card, the appointment or the chart. The linked type's service is added first. Its currency is the first line's pricing currency (changeable while it has no payment); lines priced in another currency are converted at the current receive rate, stored as a rate snapshot with the base total.
12. Discounts per line or per invoice, as an amount or a percentage; above the clinic limit (default 10%) they need `billing.discount.above_limit` and a reason.
13. An invoice has a number from one clinic sequence per year, never reused (offline: criterion 27). States: draft «مسودة» (editable), issued «صادرة», partly paid «مدفوعة جزئيًا», paid «مدفوعة», voided «ملغاة». An issued invoice is changed only by voiding it with a reason (`billing.void`) and issuing another; nothing is hard-deleted.
14. The balance stays in the invoice currency; anywhere it is shown, today's equivalents in the other enabled currencies are shown beside it.

Receipts and mixed payments (BIL-18 to BIL-23; OD-08)
15. A receipt belongs to the cashier's open cash session and holds tender lines (in), change lines (out) and at most one rounding line; each line stores currency, amount, the rate row (or override), the equivalent in the invoice currency and in the base currency.
16. The payment follows BIL-19 at full decimal precision (decimal.js, NUMERIC columns, never floats): tenders at receive rates; over-payment → the cashier picks one or more change currencies, converted at give rates and rounded to each cash unit; the residue of at most half a unit goes to the rounding line, or to patient credit if the patient chooses; under-payment leaves the invoice partly paid and shows the remainder in every enabled currency.
17. Change in a currency the drawer cannot cover (expected balance) warns «لا يكفي في الصندوق» and suggests another currency; it does not block.
18. A deposit «عربون» may be taken on any invoice, draft included, or with no invoice as patient credit; credit is held in the base currency with its rate and applied to a later invoice without re-conversion.
19. An installment plan on an issued invoice: a down payment and dated installments in the invoice currency, written by hand, no interest; each installment is paid by a normal receipt at that day's rate; an installment past its date is marked «متأخر».
20. A refund is a change-direction receipt at the give rate, needs `billing.refund` and a reason, defaults to the original tender currencies and never exceeds what was paid in base terms.
21. Release 1 takes cash only; «تحويل / محفظة» may be recorded as an SYP tender with a reference, without integration.

Cash sessions and the daily close (BIL-24 to BIL-29, BIL-36 daily close; OD-08)
22. A member with `billing.cash.session` opens their own session in a branch (online only, OD-29) with an opening float per enabled currency; one open session per member and branch. The doctor role has the key as a sensitive toggle, off by default.
23. Movements per currency: sale, refund, expense (category, note, optional photo), deposit to the safe, float adjustment. Expected balance = float + movements.
24. The close is blind: the cashier enters the count per currency (optionally by note), then sees expected and difference. A difference larger than the clinic threshold per currency (default two cash units) needs approval by `billing.cash.approve` with a note; differences are never netted across currencies.
25. The Z report (A4 and 80 mm) prints per currency: float, sales, refunds, expenses, safe deposits, expected, counted, difference, approver; and the rounding total.
26. The owner sees open and closed sessions per branch and the day's close per currency; a session left open past the branch day shows «لم يُغلق».

Offline cash (SCH-31; OD-29, OD-170; ADR-0031)
27. On a reception device in offline mode (A-05), a member with an open session may issue invoices, take receipts and refunds at the last synced rate; numbers are provisional «م-» until sync; each receipt prints «دون اتصال» with the rate and its time. Open, close, expense, safe deposit, float adjustment, rate entry, void and override need the connection and say so.
28. Offline payments ride A-05's command outbox (client UUIDs, replay, upload order, conflicts returned, never dropped); at sync the server keeps the stored rate, assigns final numbers and lists remaps in «بعد المزامنة» with reprint.

Doctor share data (BIL-32, BIL-33; OD-08)
29. Each doctor has a commission rule per clinic: a percentage of collections with an effective-from date, no preset value, lab-cost deduction off (on: full or a percentage). The statement is A-12.
30. Every receipt amount is allocated to invoice lines (oldest first unless the cashier chooses), so collections per doctor and service are exact.

Receipt print (BIL-30)
31. Arabic RTL receipts at 58 mm, 80 mm and A5 show the clinic and branch, invoice number, every tender and change line with currency and rate, the rounding line, the balance or credit, and a footer with the rates in effect and their time; «نسخة» on reprints; Vazirmatn, Western digits (OD-20); same print path as A-05 tickets.

Settings and audit
32. Owner settings: currencies per branch, cash units, base currency, SYP display, stale hours, override maximum, discount limit, close threshold, expense categories, price list, commission rules.
33. Audit rows (no names, phones or amounts in free text): rate entered, override, discount above limit, invoice issued and voided, refund, session opened and closed, close approved, base currency changed, settings changed.

## Edge cases
- A rate entered between two tenders of one receipt: the receipt uses the rates shown when the cashier started it; saving after a newer rate asks once.
- A patient pays more than all their open invoices: the rest becomes credit only if the patient chooses; otherwise change.
- A voided invoice with payments: void needs the payments refunded or moved to credit first.
- A branch turns off a currency its open sessions hold: refused until those sessions close.
- Two devices pay the same invoice offline: both are kept; the overpayment becomes credit at sync and is listed.
- A rate in the future (later today) is not current until its time.

## Permissions
| Action | Owner | Doctor | Receptionist | Assistant | Accountant | Support |
|---|---|---|---|---|---|---|
| See invoices, receipts, balances (`billing.view`) | ✓ | own patients | ✓ | – | ✓ | read |
| Invoices and payments (`billing.charge`) | ✓ | toggle | ✓ | – | ✓ | – |
| Own cash session (`billing.cash.session`) | ✓ | toggle (off) | ✓ | – | ✓ | – |
| Rates (`billing.rates.manage`, sensitive) | ✓ | – | toggle (off) | – | ✓ | read |
| Rate override, discount above limit, refund, void (sensitive) | ✓ | – | toggle (off) | – | ✓ | – |
| Approve close differences (`billing.cash.approve`) | ✓ | – | – | – | ✓ | – |
| Billing settings, price list, commission rules (`billing.setup.manage`) | ✓ | – | – | – | – | read |
Branch-scoped roles act in their branches.

## Money, abuse and privacy
Money in `bigint` minor units and NUMERIC rates only; a lint rule and a property test refuse floats. Tenant scoping: every new table carries `tenant_id` with FORCE RLS and isolation cases. Append-only: rates, receipts, receipt lines, movements and audit (no UPDATE or DELETE grants). Abuse: overrides bounded and audited; refunds capped; blind close; a voided invoice keeps its number; a member sees only their own session's expected balance before counting. Never in logs, spans, errors or audit text: names, phones, file numbers, invoice line text. Offline store: today's branch prices and rates only, deleted at sign-out. Synthetic data only; the generator adds price lists, rates and a day of payments.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | API tests: currency toggles, units, base lock after the first posting, SYP display flag |
| 5–9 | Unit tests of current-rate choice, cross rates and the guards (stale, none today, ±10%, ×100); API tests of override bounds and audit |
| 10–14 | API tests of price per branch, invoice currency and snapshot, discounts, states, void, numbering without reuse |
| 15–17 | Golden test from the domain doc (1,000,000 SYP paid with 50 USD and 200 TRY, change rounded to 10, rounding ≤ 5); property test: lines + rounding = amount applied, no drift; drawer-short warning |
| 18–21 | API tests of deposit, credit applied, installments and «متأخر», refund cap and permission |
| 22–26 | API tests: one session per member and branch, blind close hides expected until counted, differences per currency never netted, approval; Z report golden images |
| 27, 28 | The S1 offline suite extended with sale and refund offline, sync, remaps and a double payment |
| 29, 30 | Unit tests of allocation; a hand-computed sample month of collections per doctor |
| 31 | Golden images of 58 and 80 mm and A5 receipts (online, offline, reprint, SYP display) |
| 32, 33 | Route permission matrix with toggles on and off; one audit row per event, no personal data; isolation cases |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (invoice and mixed payment; installment; blind close; offline sale) |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark. Reception and cashier (desktop, 10-inch tablet):
- **«أسعار اليوم»** card on the reception board and the billing home: each currency's rate, its age, the CBS reference; states: fresh, stale, none today, offline (last synced).
- **Invoice** (drawer from the queue card, the appointment or the chart): lines from the price list, discounts, totals with equivalents, deposit; states: draft, issued, partly paid, paid, voided, offline provisional.
- **Payment** dialog: tender per currency with quick note buttons, live remainder in every currency, change currency choice, rounding or credit, drawer warning, override; states: exact, over, under, no rate, offline.
- **Installment plan** dialog; **refund** and **void** dialogs.
- **Patient balance** card in the chart: open invoices, credit, installments due and overdue.
- **«صندوقي»**: open with float, movements, expense, safe deposit, blind close, Z report; states: none open, open, counting, awaiting approval, closed, offline.
- **Receipt and Z report previews** (58, 80 mm, A5).
Owner and accountant (desktop): **«الصناديق»** (sessions per branch, approvals, the day's close per currency); **«أسعار الصرف»** (history, entry, override limit); **«الأسعار والخدمات»** (price list, branch prices); **«إعدادات الفوترة»** (currencies, units, base, SYP display, limits, expense categories); **«عمولة الأطباء»** (rules). States: empty, loading, error, read-only (support), permission-denied.

## Out of scope
Commission statements and payout, revenue, receivables, aging, rounding and expense reports, Excel and PDF export (A-12); treatment-plan quotes and «rate guaranteed until» (BIL-16, dental phase); a double-entry ledger (BIL-39); card and wallet integrations; market-rate scraping (BIL-11); a currency-exchange desk (BIL-40); patient-app payments (A-11).

## Open questions
Asked of the owner on 2026-12-10 with a recommendation each (OD-186 to OD-190); this section empties when answered.
1. One spec or two (A-06a rates, prices, invoices, payments; A-06b sessions, close, offline cash)? Recommended: one spec, split into slices by the plan, as A-05 (OD-163).
2. Who opens an invoice and when? Recommended: reception, any time today, from the queue card, the appointment or the chart, with the type's service added; the doctor picks services in A-07.
3. Price list scope? Recommended: one clinic list with an optional price per branch.
4. Commission statement here or in A-12? Recommended: rules and allocation here, the statement in A-12.
5. Default limits? Recommended (guesses): discount above 10% needs the permission; a close difference above two cash units needs approval; override within ±3%.
