# A-06-02 Money core, currencies per branch and billing settings

Status: Planned · Tier: T0 · Branch: `feat/A-06-02-money-core-and-settings`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 1–4, 32 (currencies, units, base, SYP display, stale hours, limits, threshold, expense categories), 33 (settings and base changes) · Requirements: BIL-01 to BIL-05, BIL-31, PLT-03 (currencies per branch)

## Goal
The owner sets which currencies each branch takes, each cash unit, the base currency (locked after the first posting) and the billing limits; every later slice computes money through one tested package.

## Plan
1. Contracts — `billing-settings` schemas; amounts as minor-unit strings, rates as decimal strings.
2. Database — `currency_setting` per tenant and branch (FORCE RLS, isolation cases), billing keys in the settings cascade, the clinic's `first_posting_at` marker that later postings set; the `billing.*` permission keys and role defaults with the sensitive toggles of the spec's table.
3. API — `@shifa/money` (new package: decimal.js, minor units per currency, conversion through the base at full precision, cash-unit rounding with ties to the patient, the BIL-19 payment calculator as a pure function); billing settings routes, currency toggles (at least one on; refused while open sessions hold it, checked from A-06-05), base change and lock; a lint rule refusing floats in money code.
4. Web — none (A-06-10).
5. Flutter — none.
6. End-to-end — none.

The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: unit and property tests of `@shifa/money` (conversion, cross rates, rounding ties, the domain golden example of 1,000,000 SYP paid with 50 USD and 200 TRY, lines + rounding = amount applied); API tests of toggles, units, base lock, SYP display flag; route matrix rows; isolation cases; audit rows.
Estimated hand-written lines: ~3,900 (budget ~4,000; re-estimated at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «إعدادات الفوترة» (every row: `GET/PUT /billing/settings`, `POST /billing/settings/base`, expense categories), `GET /billing/context` (used by «الدفع» and «أسعار الصرف»'s guards card), «صندوقي»'s doctor-without-key row; the ten `billing.*` keys in `GET /auth/session` and A-01b's sensitive toggles (analysis 2, items 2 and 4).
- Spec criteria added: 52 (gaps 53–58); improvement 4 (stale hours default 8, criterion 7); improvement 9's note lists per currency in the cash-unit settings.
- `@shifa/money` used by both the server and the payment dialog (analysis 4; the server authoritative) is the recommendation awaiting the owner's confirmation; record the answer in this file before the slice starts.
- Components: none.

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
