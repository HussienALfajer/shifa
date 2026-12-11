# A-06-02 Money core, currencies per branch and billing settings

Status: In review · Tier: T0 · Branch: `feat/A-06-02-money-core-and-settings`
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
- `@shifa/money` used by both the server and the payment dialog (analysis 4; the server authoritative): confirmed by the owner on 2026-12-11, before the build started.
- Components: none.

## Built
- `packages/money` (`@shifa/money`, new; decimal.js 10.6.0 at 40 significant digits): currencies, minor units and their wire form, default cash units (SYP 10, TRY 5, USD 1) and the notes in circulation; rates as units per base unit with receive and give sides (give ≤ receive); conversion through the base (money enters at receive rates, leaves at give rates), cross rates; rounding to the cash unit with a tie to the patient (up when they receive, down when they pay), floor, ceil, half-even cuts to minor units; percentages as decimal strings; `computePayment()` (BIL-19): tender equivalents, remainder in every enabled currency, change in one or more currencies (whole units for all but the last, nearest unit for the last), a signed rounding line in the invoice currency or the residue to credit in the base; `fullTender()` («كاملًا») and `equivalents()`.
- `shifa/no-float-money` (ESLint): no fractional or exponent literal, no `parseFloat`, no `Math.round/floor/ceil/trunc/fround` in money code; a package names its money files (`createConfig({ money })`): `packages/money/src/**`, `apps/api/src/modules/billing/**`.
- Database (expand only): `20261211140058_a06_billing_setup` (tables) and `20261211140059_a06_billing_setup_policies` (ENABLE + FORCE RLS, tenant policy, grants, and the `billing_setup_guard` trigger: `first_posting_at` is set once and never cleared or moved, `version` never goes back). `billing_setup` (one row per clinic: version, `first_posting_at`, who saved), `currency_setting` (a branch's switch of one currency, uuid key, unique per branch and currency; no row = enabled), `expense_category` (archived, never deleted; active labels unique case-insensitively), `billing_base_change` (append-only, with the reason). Isolation cases in `packages/db/test/isolation/cases/billing.ts`. Rollback: drop the policies and tables in a contract migration (nothing reads them before A-06-03).
- Settings cascade: ten organization keys (`billing.base_currency`, `billing.syp_display`, `billing.stale_hours`, `billing.confirm_change_pct`, `billing.override_max_pct`, `billing.discount_limit_pct`, `billing.close_threshold_units`, `billing.cash_unit.syp|try|usd`), read and written through the settings module's new `clinicValues()` / `writeClinicValue()` (409 `setting_locked` under a lock).
- Permissions: the ten `billing.*` keys; sensitive: `billing.charge`, `billing.cash.session`, `billing.rates.manage`, `billing.rates.override`, `billing.discount.above_limit`, `billing.refund`, `billing.void`. Defaults: owner all ten; doctor `billing.view`, `billing.charge`; receptionist `billing.view`, `billing.charge`, `billing.cash.session`; assistant none; accountant all but `billing.setup.manage`. Arabic words for the seven toggles on the team screen.
- API (`src/modules/billing/`): `GET /billing/settings`, `PUT /billing/settings`, `POST /billing/settings/base` (`billing.setup.manage`; a support session reads) and `GET /billing/context?branchId=` (`billing.view` in the branch). Audit `billing.settings_changed` (field names and short values; never a category label) and `billing.base_changed` (the two codes). Error code `base_locked` (with `firstPostingAt`); validation reasons `last_currency`, `override_max_bound`, `cash_unit`, `percent`, `max_categories`.

## Built differently from the plan
- The doctor's `billing.charge` is on by default and switchable: the spec's table says «toggle» for it and «toggle (off)» for the drawer, so only the drawer is off. Reception's sensitive billing keys are off by default, as the table says.
- `POST /billing/settings/base` takes `expectVersion` too, so a base change decided on old settings answers 409 `stale` like a save (contract row updated).
- An active expense-category label used twice answers 409 `name_taken` with `existingName` (the contract named no error for it; contract row updated).
- `BillingContext` also carries `branchId`, `timeZone` and `rounding` (contract updated); `session` stays null and `lockedOn[]` empty until A-06-05 opens sessions, which also adds 409 `currency_in_open_session`.
- Notes in circulation are constants of `@shifa/money`, read only on the screens (improvement 9), not a setting.
- A currency's cash unit applies from the save; the close threshold is kept in units, so it follows the unit (gap 56).

## Stopped at
Built and verified 2026-12-11; PR open with auto-merge. A-06-03 is next and was not started (owner, 2026-12-11).

## Evidence
- `@shifa/money`: 24 tests (golden example: 1,000,000 SYP paid with 50 USD and 200 TRY at 18,500 and 41.27 per USD → change 14,650 SYP, rounding 3.50 SYP; 2,000 random payments where tenders − change − rounding = applied and applied + remainder = due, exactly).
- `scripts/test/eslint-no-float-money.test.mjs`: 2 tests.
- `apps/api/test/billing/settings.test.ts`: 14 tests (role defaults and toggles in the session, defaults, owner-only and support read, currency toggles and `last_currency`, units and limits with every refusal, 409 `stale`, categories, audit without labels, base change and 409 `base_locked`, the context and its access).
- `@shifa/db` isolation, RLS presence, privileges, schema keys and architecture: 195 tests green with the four new tables.
- `verify` (fast), second run: format, instructions, lint-root, scripts-test, file-length, pub-get and drift pass; `@shifa/api` 1828 tests passed and 10 failed in tests that list the permission keys, settings and routes (updated; those 10 files, 91 tests, now pass); e2e 1 failed (`clinic-web-a05-after-sync` (3), A-05, untouched) under memory pressure. First run: format, instructions, lint-root, scripts-test, file-length, pub-get and drift pass; typecheck+lint+test failed on `schema-keys` (`currency_setting` had a text column in its key; fixed with a uuid key) and the Dart client's enum count (fixture `base_locked` added). After the fixes the billing and architecture API tests (38) and the DB tests above pass. e2e: 70 passed, 1 failed (`clinic-web-a03-owner` «حقل جديد» at 20 fields, A-03, untouched here) while the kernel killed a process for lack of memory; CI's `verify (full)` is the gate.
- Review findings fixed: a branch sent twice could end with no currency (last entry now wins); swapping category labels in one save gave 500 (renamed rows first take their id as label); the currency audit kept full branch ids up to five and the count (1 KB audit limit); the database now refuses clearing or moving `first_posting_at` or lowering `version` (trigger, tested). Deferred to `docs/backlog.md` (From A-06-02): no rate today in `computePayment`, base pinned on `billing_setup` at the first posting, lint rule gaps, base off in a branch, doctors' own-patient limit. Owner questions OD-191 and OD-192.

## Notes for the next session
- A-06-03 builds on `@shifa/money` (`isValidPair`, `rateOf`, `crossRate`) and reads `staleHours`, `confirmChangePct` and `overrideMaxPct` through `billingValues()` in `modules/billing/settings-store.ts`.
- The first invoice, receipt or cash movement (A-06-04b, A-06-05, A-06-06) must set `billing_setup.first_posting_at` once (`lockSetup()` then update where it is null), which locks the base.
