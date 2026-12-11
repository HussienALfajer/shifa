# A-06-01 Design slice: every A-06 screen and the screen-to-API contract

Status: Planned · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-06-01-design-and-screen-contract`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), section "Screens" (all of it), criteria 1–33 as seen on screen · Requirements: BIL-01 to BIL-33, BIL-35, BIL-36 (daily close), SCH-05, SCH-31, PLT-03 · Decisions: ADR-0018, ADR-0031, ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, OD-08, OD-09, OD-29, OD-80, OD-170, OD-186 to OD-190

First slice of A-06 (ADR-0047, ADR-0053): nothing of A-06 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-06 screen in Play (today's rates in every state, an invoice from the queue card to paid, the mixed payment of the spec's story with change and rounding, a partial payment and an installment plan, a deposit, a refund and a void, a drawer opened and closed blind with a difference sent for approval, a sale offline and its remap after sync, every receipt width and the Z report, then the owner's and accountant's screens), keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-06-02 to A-06-08 build and A-06-10 to A-06-13 draw from.

## Plan
**Research first** (ADR-0053): the repository's research on billing and cash (`docs/research/README.md`: RN-09 multi-currency billing, RN-07 competitors, RN-11 the reception day, RN-16 money primitives; S1 and S3 spike results for offline and Arabic print; `docs/domain/billing-multicurrency.md`), then Claude's own research where it is thin (multi-currency POS tender screens and change in two currencies, blind close and Z reports in retail POS, how cashiers enter notes quickly, Syrian and Turkish note denominations in 2026, receipt layouts at 58/80 mm with several currencies, rate-board practice at exchange offices, installment and deposit flows in clinic software), cited in this file.

Every board as in A-05-01: Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components (Drawer «wide», Dialog, AlertDialog, RecordList, DescriptionList, NumberInput, SegmentedControl, Select, Callout, PageBanner, Badge, Toast, EmptyState, Skeleton, Ticket's print frame); `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024 (the reception tablet), phone 390 where the spec puts a screen on it; receipts 58, 80 mm and A5, the Z report A4 and 80 mm; Western digits (OD-20); synthetic names and amounts from `@shifa/testing` only; every state reachable; checked for literal colours, unknown tokens and hand-drawn copies before showing. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049), below the A-05 rows.

Synthetic scenario for every board: the A-05 clinic «مجمع النجار الطبي», فرع الشهباء (SYP, TRY, USD on) and فرع اعزاز (TRY and USD), base USD, rates 1 USD = 145.25 SYP receive / 144.50 give and 1 USD = 41.80 TRY; the spec's stories (ريم أحمد's «معاينة» 1,500 ل.س; the 400 USD implant paid 200 USD + 4,000 TRY + 18,000 SYP; half paid with an installment next month; a −20 TRY close).

### Checkpoint 1 — reception and cashier (owner approval, one screen at a time)
- `A06Rates` «أسعار اليوم» card on the reception board (A-05's `A05Board`) and the billing home: fresh, stale «السعر قديم», none today (foreign tenders blocked), offline (last synced), CBS reference shown / absent.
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
Slice list approved by the owner 2026-12-11 (thirteen slices; T0 critique waived). Next: research, then checkpoint 1.

## Evidence
- `verify` (full): docs only, CI runs `verify docs`
- Screenshots / recordings: the Play boards (links added at each checkpoint)
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
Start in a fresh session with this file, the spec and `docs/slices/A-05-01-design-and-screen-contract.md` as the model. Draw checkpoint 1 one screen at a time and stop for the owner after each.
