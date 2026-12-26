# Spec A-06: billing in three currencies — rates, prices, invoices, mixed payments, cash sessions, daily close

Status: Approved by the owner 2026-12-10; amended 2026-12-11 from the drawings approved in A-06-01 (criteria 7, 9, 27 changed; 34–53 added); amended 2026-12-12 at the A-06-05 plan (criteria 23 and 46: OD-196, OD-197) · Date: 2026-12-10 · Risk tier: T0 (money, tenancy/RLS, permissions, audit, migrations, offline sync) · Owner: product owner
Screen-to-API contract: [A-06-screen-contract](A-06-screen-contract.md). Builds on [A-03](../patients/A-03-patients.md), [A-04](../scheduling/A-04-appointments.md) and [A-05](../scheduling/A-05-queue-and-reception-day.md) (order: OD-75). Decisions: ADR-0018 (TRY rounding default replaced by OD-09), ADR-0031, ADR-0047, ADR-0053; OD-08, OD-09, OD-29, OD-170, OD-186 to OD-190. One spec by the owner's choice (OD-186), above the usual size. Domain: [billing-multicurrency](../../domain/billing-multicurrency.md). Screens: inventory below; drawn in the design slice before the API (ADR-0047).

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
7. Guards: a rate older than 8 h (clinic setting; A-06-01 improvement 4) shows «السعر قديم» everywhere it is used; with no rate since the branch day began, foreign-currency tenders are blocked unless a rate override is used (criterion 8); a change over the clinic's confirmation limit (default ±10%) from the previous rate asks for confirmation with a reason; a value about ×100 or ÷100 of the previous one is refused with «هل أدخلت السعر بالليرة القديمة؟».
8. A single payment may use another rate with `billing.rates.override`, a reason and a deviation within the clinic's maximum (default ±3%); audited with both rates.
9. Removed by the owner (2026-12-11, A-06-01): no Central Bank reference rate is shown or stored in Release 1; BIL-10 is deferred.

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
20. A refund is a change-direction receipt at the give rate, needs `billing.refund` and a reason, defaults to the original tender currencies and never exceeds what was paid in base terms. What the rates' move since the payment keeps or costs is stored on the refund as its exchange difference, apart from the cash unit's rounding (audit BIL-8). A refund given offline is cash already handed over: it is taken when it is within what was paid and not yet given back, counted in the currency it was paid in or the invoice's, whatever that is worth at the give rate now, and never twice. A part of it uses its share of what was paid, not its worth now, so the parts add up to the whole and the invoice owes again what was handed over; more than what is left in the currency it was paid in, or of what the invoice still counts as paid, is refused, however little that is worth now. What the invoice counts as paid falls by exactly the cash of an offline refund in its currency, but by the worth of an online one: after such a part refund online and a fall of the rate, the rest can be more than the cash left (OD-309, open). All that the invoice was paid is always taken, also when rounding the change left a little less cash (built as recommended, OD-309; audit BIL-1).
21. Release 1 takes cash only; «تحويل / محفظة» may be recorded as an SYP tender with a reference, without integration.

Cash sessions and the daily close (BIL-24 to BIL-29, BIL-36 daily close; OD-08)
22. A member with `billing.cash.session` opens their own session in a branch (online only, OD-29) with an opening float per enabled currency; one open session per member and branch. The doctor role has the key as a sensitive toggle, off by default.
23. Movements per currency: sale, refund, expense (category, note; an optional photo, OD-196, built in A-07-09), deposit to the safe, float adjustment. An expense, a deposit to the safe and a float adjustment carry a client-chosen id: a retry after a lost answer is the same movement, never a second one (audit BIL-3). Expected balance = float + movements.
24. The close is blind: the cashier enters the count per currency (optionally by note), then sees expected and difference. A difference larger than the clinic threshold per currency (default two cash units) needs approval by `billing.cash.approve` with a note; differences are never netted across currencies. A count that includes cash the offline sync brought after an earlier count needs approval whatever the difference, and the session keeps showing that cash, taken and given apart.
25. The Z report (A4 and 80 mm) prints per currency: float, sales, refunds, expenses, safe deposits, expected, counted, difference, approver; and the rounding total. The column adds up as printed: sales below zero (change given in a currency that took nothing) and an expected balance below zero keep their minus, and a doctor's payment given back from an earlier drawer has its own line «عكس دفعة حصة طبيب». The rounding total says whose it was, «لصالح العيادة» or «على العيادة» (sweep R-1).
26. The owner sees open and closed sessions per branch and the day's close per currency; a session left open past the branch day shows «لم يُغلق».

Offline cash (SCH-31; OD-29, OD-170; ADR-0031)
27. On a reception device in offline mode (A-05), a member with an open session may issue invoices, take receipts and refunds at the last synced rate; numbers are provisional until sync and read as words, «فاتورة مؤقتة 12», «إيصال مؤقت 7» (a prefix like «م-12» reverses in right-to-left text); each receipt prints «دون اتصال» with the rate and its time. Open, close, expense, safe deposit, float adjustment, rate entry, void and override need the connection and say so.
28. Offline payments ride A-05's command outbox (client UUIDs, replay, upload order, conflicts returned, never dropped); at sync the server keeps the stored rate, assigns final numbers and lists remaps in «بعد المزامنة» with reprint. Offline money is accepted up to 7 days after it was taken (built as recommended, OD-308), then refused and shown with the cash to settle. Cash synced after a session's count stands beside that count; when the session is counted again it is inside the new one (audit BIL-9). It is shown on the day it arrives as well as on the session's own day. A device can name only its member's open session or the one its last snapshot gave it, and rates of that snapshot or later; a session that ended more than 36 hours before the cash moved never takes it, nor does one that is not open take cash said to have moved before a rate or an online invoice it names existed. A refused command stays on the device for its member to review; the clinic's audit log keeps its amounts and reason, which no screen shows yet.

Doctor share data (BIL-32, BIL-33; OD-08)
29. Each doctor has a commission rule per clinic: a percentage of collections with an effective-from date, no preset value, lab-cost deduction off (on: full or a percentage). The statement is A-12.
30. Every receipt amount is allocated to invoice lines (oldest first unless the cashier chooses), so collections per doctor and service are exact.

Receipt print (BIL-30)
31. Arabic RTL receipts at 58 mm, 80 mm and A5 show the clinic and branch, invoice number, every tender and change line with currency and rate, the rounding line, the balance or credit, and a footer with the rates in effect and their time; «نسخة» on reprints; Vazirmatn, Western digits (OD-20); same print path as A-05 tickets.

Settings and audit
32. Owner settings: currencies per branch, cash units, base currency, SYP display, stale hours, override maximum, discount limit, close threshold, expense categories, price list, commission rules.
33. Audit rows (no names, phones or amounts in free text): rate entered, override, discount above limit, invoice issued and voided, refund, session opened and closed, close approved, base currency changed, settings changed.

From the drawings (A-06-01, approved by the owner 2026-12-11; numbers in brackets are the slice file's gaps and improvements)
34. «الحسابات» is the billing home (`billing.view`): today's rates, «صندوقي» and today's unpaid invoices; reception sees rates as a one-line strip on «الدور اليوم». «لا سعر اليوم» and «قديم» are separate states; the base currency needs no rate; a rate later today shows «يبدأ» and is not used before its time; a branch rate is marked and shown beside the clinic's [gaps 1–7]. The cross rate through the base, a quick conversion for information and a «سعر جديد» toast on a new rate are shown [improvements 1–3].
35. The appointment type's service is an ordinary removable line; a service with no branch price uses the clinic price, marked; an earlier open balance is shown and can be paid with the invoice, oldest first [gaps 8, 9, 11, 28].
36. A discount above the limit without the permission is refused with a message; with it, a reason code from a short list is required [gap 10]. Void, refund and override reasons are codes too, with an optional note [gap 26; the refund and override reason lists drawn on «التقسيط والاسترداد والإلغاء» and «الدفع»].
37. Changing the invoice currency reconverts every line at the current receive rate; a deposit locks the currency like a payment, and the reason is shown [gap 12].
38. Every total shows today's equivalents and the time of the rates used; the doctor's four most frequent services are offered as chips; a draft changed on another device is never overwritten (409 with the current version) [improvements 5–7].
39. With no rate today, the invoice currency is still taken and other currencies are blocked [gap 14]. Change is worked out in the invoice currency and converted at the give rate of each chosen change currency; each change line says how it was reached; «دولار والكسر بالليرة» gives whole dollars and the rest in SYP [gap 15]. The residue goes to the rounding line by default or to credit if the patient chooses; credit from another currency is converted at today's receive rate [gaps 16, 17].
40. «تحويل / محفظة» is a non-cash SYP line with a reference, without rounding, outside the drawer's cash and shown apart on the drawer and the Z report [gaps 18, 32].
41. A rate entered while the payment dialog is open recalculates it once with a message and a button naming the new rate; a failed save records nothing and says not to hand back change [gaps 19, 20].
42. The payment dialog shows what remains in every enabled currency as tenders are entered, note buttons per currency with «كاملًا», and after saving the change to hand back shown large [improvements 8–10].
43. An installment plan must add up to what is left (saving is refused with the difference); only unpaid rows are edited, audited; a down payment opens the payment dialog; the plan can be filled evenly by month and printed for the patient [gap 21; improvements 11, 13].
44. A refund is capped at what the patient paid net of change; it defaults to the original currencies; it may go to the patient's credit; a refund the drawer cannot cover warns and offers SYP at the give rate [gaps 22–24]. Voiding an invoice with payments runs the refund or credit step and then the void; after a void a new draft with the same lines is offered [gap 25; improvement 12].
45. The patient's balance card shows what is owed per currency with equivalents, credit, the next or overdue installment, «دفع الكل، الأقدم أولًا» and «عربون أو رصيد» (a deposit with no invoice); an approximate total in the base currency «للاطلاع» and the patient's movements list; the doctor sees it read only for own patients [gaps 27–29; improvements 14, 15].
46. The cashier never sees the expected balance before the count, during the shift either; the count is saved before expected and difference appear and is not edited; before the count the cashier sees how many sales and refunds the session holds, not their amounts (what they entered themselves, the float, expenses, safe deposits and float adjustments, keep theirs; OD-197); a difference above the limit stops payments in that session until approved or sent back for a recount [gaps 30, 31]. The float is pre-filled from the cashier's own last close in the branch; any currency may be counted by notes; the Z report shows the receipt count [gap 33; improvements 16–18].
47. Receipts print as an image on thermal printers through A-05's ticket path; a part-payment receipt prints what is left, its equivalents and the next installment; receipts and refunds print at 58 or 80 mm (branch setting), the invoice and schedule at A5, the Z report at 80 mm and A4 [gaps 34–36].
48. At sync, an invoice paid from two devices keeps both payments and the excess becomes credit, listed with «استرداد الزيادة», which starts at that excess and not at the patient's whole credit; an offline payment that used credit spent or freed meanwhile is kept with the cash that was taken and the change that was given, and what it no longer covers is owed again and said on its row; an offline refund of an already refunded receipt is not saved and points to «صندوقي»; a payment after an online plan change goes to the oldest installment; a rate entered during the outage is noted and the receipts keep their rate; every such row stays until reviewed [gaps 37–39].
49. «الصناديق» shows per currency the closed sessions' expected, counted and difference, what open sessions hold and the safe deposits, never netted; a session open past its day takes no payments and accounts can remind the cashier (nobody force-closes it); nobody approves their own session's difference [gaps 40–42].
50. A large rate change needs a reason; the first rate has no comparison guard; a branch rate ends with «العودة إلى سعر العيادة», an appended row; the history shows each rate's change from the previous one [gaps 43–45; improvement 19].
51. A new price applies to new invoices only; issued invoices and today's drafts keep theirs until a line is edited; a used service is deactivated, never deleted; a branch price is in the service's currency; a currency change empties the price and clears branch prices; active names and given codes are unique; each appointment type has one default service, linked from the service; a service lists its price changes [gaps 47–52; improvement 20].
52. The rate-change confirmation limit is a clinic setting (default 10%); the override maximum is at most 10%; a currency held by an open session in a branch cannot be turned off there; a cash unit change applies from the save and moves the close threshold with it; the base change before the first posting needs a confirmation and a reason and does not convert rates; expense categories are archived, not deleted [gaps 53–58].
53. A doctor with no commission rule earns zero until one exists, flagged on the screen; a rule, the first one too, starts on the day the doctor joined or later and after the last month whose statement is approved, so a wrong one can be corrected for the months still open and never changes an approved one; a wrong percentage is corrected from the day after the rule's own date, and that first day keeps it (one rule per doctor and date; [backlog](../../backlog/billing.md)); the screen offers the first day of the current month for a later rule (built as recommended, waiting for the owner: OD-318; it was "the first day of the current month or later" for every rule but the first); the lab cost is recorded per invoice line by reception or the accountant, never by a doctor on their own lines, audited, and deducted from collections before the percentage; collections are money received on the doctor's lines after refunds [gaps 59–62].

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
| Approve close differences (`billing.cash.approve`) | ✓ | – | – | – | ✓ | read («الصناديق», A-06-01) |
| Billing settings, price list, commission rules (`billing.setup.manage`) | ✓ | – | – | – | – | read |
Branch-scoped roles act in their branches.

## Money, abuse and privacy
Money in `bigint` minor units and NUMERIC rates only; a lint rule and a property test refuse floats. Tenant scoping: every new table carries `tenant_id` with FORCE RLS and isolation cases. Append-only: rates, receipts, receipt lines, movements and audit (no UPDATE or DELETE grants). Abuse: overrides bounded and audited; refunds capped; blind close; a voided invoice keeps its number; no member sees the expected balance of their own open session before the count is saved; holders of `billing.cash.approve` see every session's (criterion 46); a refused offline payment or refund and a replaced rate used offline each write an audit row (ids, codes, amounts). Never in logs, spans, errors or audit text: names, phones, file numbers, invoice line text. Offline store: today's branch prices and rates only, deleted at sign-out; refused money waits for review as A-05 "Data and privacy" says. Synthetic data only; the generator adds price lists, rates and a day of payments.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | API tests: currency toggles, units, base lock after the first posting, SYP display flag |
| 5–8 | Unit tests of current-rate choice, cross rates and the guards (stale, none today, ±10%, ×100); API tests of override bounds and audit |
| 10–14 | API tests of price per branch, invoice currency and snapshot, discounts, states, void, numbering without reuse |
| 15–17 | Golden test from the domain doc (1,000,000 SYP paid with 50 USD and 200 TRY, change rounded to 10, rounding ≤ 5); property test: lines + rounding = amount applied, no drift; drawer-short warning |
| 18–21 | API tests of deposit, credit applied, installments and «متأخر», refund cap and permission |
| 22–26 | API tests: one session per member and branch, blind close hides expected until counted, differences per currency never netted, approval; Z report golden images |
| 27, 28 | The S1 offline suite extended with sale and refund offline, sync, remaps and a double payment |
| 29, 30 | Unit tests of allocation; a hand-computed sample month of collections per doctor |
| 31 | Golden images of 58 and 80 mm and A5 receipts (online, offline, reprint, SYP display) |
| 32, 33 | Route permission matrix with toggles on and off; one audit row per event, no personal data; isolation cases |
| 34–53 | Contract tests of each row of the screen-to-API contract that carries the criterion; UI code slices: the drawing's state for each |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (invoice and mixed payment; installment; blind close; offline sale) |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark. Reception and cashier (desktop, 10-inch tablet):
- **«أسعار اليوم»** card on the reception board and the billing home: each currency's rate, its age; states: fresh, stale, none today, offline (last synced).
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
None. OD-186 to OD-190 were answered by the owner on 2026-12-10 (every recommendation): one spec, split into slices by the plan; reception opens invoices (criterion 11); one clinic price list with branch prices (criterion 10); the commission statement in A-12 (criterion 29); the limits of criteria 8, 12 and 24.
