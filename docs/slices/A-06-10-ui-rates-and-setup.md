# A-06-10 UI code 1: rates and the owner's billing setup

Status: Done (#273, 2026-12-14) · Tier: T1 · Branch: `feat/A-06-10-ui-rates-and-setup` (a cloud session builds on its own `claude/…` branch)
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 1–8, 10, 29, 32, 34, 50–53 on screen; improvements 1, 2, 3 (toast), 19, 20 · Requirements: BIL-02 to BIL-09, BIL-12, BIL-31, BIL-32, SCH-05

After A-06-02, A-06-03, A-06-04a, A-06-04b, A-06-05, A-06-07 (the routes these screens read) and A-06-09 (RateCard, icons), all merged. May run beside A-06-08's review; A-06-11a starts after it (it reuses the billing data layer and i18n namespace built here).

## Goal
The owner and accountant use «الحسابات» (today's rates, «صندوقي», «بانتظار الدفع اليوم»), «أسعار الصرف», «إعدادات الفوترة», «الأسعار والخدمات» and «عمولة الأطباء» against the real API; reception sees today's rates as a strip on «الدور اليوم» and a «سعر جديد» toast; A-04's type form shows the type's default service.

## Plan
Re-planned 2026-12-14 (OD-209 to OD-211) against the built API: one slice by the owner's choice, ~6,200 hand-written lines (above the ~4,000 budget, ADR-0032), built in four checkpoints, each committed green before the next.

1. **Contracts** — check every contract row of `A06Rates`, `A06RateAdmin`, `A06Settings`, `A06PriceList`, `A06Commission` against the built routes and their fixtures first (field names, nullability, every error code and reason); a mismatch is fixed in the API with its contract test, never in the client, and listed under "Contract check" below. Known before the build: `RatesNow.rates[]` carries `state`, `current`, `clinicRate`, `lastRateBeforeToday` per currency (A-06-03); `BillingContext` has `branchId`, `timeZone`, `rounding` (A-06-02); `usedCount` and `draftsAffected` are filled by A-06-04b (OD-194).
2. **Database** — none.
3. **API** — `POST`/`PUT /billing/services` refuses `active: false` with a non-empty `appointmentTypeIds[]`: 400 `validation_failed` `reason: inactive_with_types` (OD-211; backlog A-06-04a N6), with its contract test, the contract row and the Dart fixture; any fix the contract check finds.
4. **Web** (`packages/web-shell/src/billing/`, each file under 400 lines; words in a new `billing` namespace of `@shifa/i18n`, Arabic and English):
   - **Shared ground:** the nav item «الحسابات» (icon `wallet-money`, `billing.view`) and its sub-pages by key (`billing.rates.manage` → «أسعار الصرف»; `billing.setup.manage` → «إعدادات الفوترة», «الأسعار والخدمات», «عمولة الأطباء»); routes in `router-clinic.tsx`; `billing/data.ts` (TanStack Query keys and hooks over `@shifa/api-client-ts` for context, rates now, rate history, rate entry, settings, base, services, service detail, sessions mine, unpaid today, commission rules); money and rate formatting through `@shifa/money` (`parseMinor`, `toWire`, `crossRate`, `convert`, `percentOf`), never floats; error-to-field mapping for `validation_failed` reasons; the `billing.rates` signal on A-05's staff channel refetches `rates/now` and shows the «سعر جديد» toast on «الدور اليوم» and «الحسابات» (improvement 3); support sessions read only; offline: entry and edits hidden with «يحتاج اتصالًا» (the device store's rates are A-06-13's).
   - **RateCard per tile (OD-210; backlog A-06-09 N4):** the component's tiles gain `state` (`fresh`, `stale`, `none`) and `clinicRate` (shown beside «سعر الفرع», gap 7), the card's state becoming the worst of its tiles; sheet drawn and approved first (ADR-0040), then `/ui-component` (tests, stories, axe, screenshots) and the design-system sync last.
   - **«الحسابات» home** (`A06Rates` card): RateCard `card` from `RatesNow` (states `fresh`, `next`, `stale`, `noneToday`, `none3days`, `azaz`), the cross rate (improvement 1) and «تحويل سريع» computed with `@shifa/money` (improvement 2), «العملة الأساسية»; «تعديل الأسعار» / «أدخل سعر اليوم» with `billing.rates.manage`; the «صندوقي» tile (state, receipts today, last receipt time; no amounts; its link opens «صندوقي» once A-06-12 builds it); «بانتظار الدفع اليوم» (`GET /billing/invoices?state=unpaid_today`: number or «مسودة», patient, doctor, balance with equivalents; the row's «دفع» is wired by A-06-11a); branch switch, loading, error, denied.
   - **The strip on «الدور اليوم»** (`A06Rates` strip on A-05's board): RateCard `strip` above the doctors' cards, «التفاصيل» opens «الحسابات»; hidden without `billing.view`.
   - **«أسعار الصرف»** (`A06RateAdmin`): currency switch (non-base enabled), scope (clinic or a branch); the history (keyset pages of 50, from, receive, give, `changePct` as «ارتفع 0.52 بالمئة» (improvement 19), where, by, note, reason, end rows); «سعر جديد» (one field «نقبض», «سعر بيع مختلف» for «نعطي», «يبدأ» now or later today in the branch zone, note), its answers by state (`split`, `later`, `override`, `first`, `giveAbove`, `x100` «هل أدخلت السعر بالليرة القديمة؟» never overridable, `jump` confirmation with a required reason, `not_today`, `currency_off`, `branch_not_held`), «إنهاء سعر الفرع» (`no_branch_override`); the guards card from `BillingContext`; offline, support, denied (reception), loading, error.
   - **«إعدادات الفوترة»** (`A06Settings`, one page saved at once): currencies per branch (switches; `lockedOn[]` and 409 `currency_in_open_session` naming the cashiers from `GET /billing/sessions`), cash unit per currency, «عرض بالليرة السورية», stale hours, the rate-change confirmation, override maximum, discount limit, close threshold (shown in each currency), expense categories (`EditableList`; add, rename, move, archive, restore; `max_categories`, `name_taken`); every save answer (`last_currency`, `override_max_bound`, `cash_unit`, `percent`, `stale` drawn at once); the base currency with its lock (`firstPostingAt`) and the change dialog with a reason (`base_locked`, `stale`); dirty state with leave guard; offline, support, denied (accountant), loading, error.
   - **«الأسعار والخدمات»** (`A06PriceList`): search in the body (name or code start), filter all / active / inactive, keyset pages; the service form (name, optional code, currency, price, a price per branch in the service's currency, the appointment types that start with it, active), `name_taken` and `code_taken` with «فتح الخدمة» (gap 51), `branch_price_currency`, `price_required` on a currency change (gap 50), `inactive_with_types` (OD-211: the types field disabled while «غير فعّالة», with the reason), `moved[]` as a note, `stale`; the price history under the form (improvement 20) and `draftsAffected` (gap 47); deactivation, never delete (gap 48); offline, support, denied (accountant), loading, error, empty.
   - **«عمولة الأطباء»** (`A06Commission`): the doctors with their current rule and «بلا قاعدة» with `collectedSinceJoin` (gap 59); a new rule (percentage, effective from, lab cost off / full / a part), `pct_range`, `before_month_start` (gap 60); the worked example on 1,000.00 USD with the lab cost (client, `@shifa/money`); the earlier rules; offline, support, denied (accountant), loading, error, empty.
   - **A-04's type form** (`scheduling/types/type-form.tsx`): the type's `defaultServiceId` shown read only by name with a link to «الأسعار والخدمات» (analysis 2 item 3), with `billing.setup.manage`; nothing without it.
5. **Flutter** — none.
6. **End-to-end** (`e2e/tests/clinic-web-a06-setup.spec.ts`, a seeded clinic with two branches): enter a rate and a split rate, the ×100 refusal and the large-change confirmation, the strip and toast on the board within 2 s; set currencies and units and change the base before the first posting; price a service with a branch price and link a type, see it on the type form; a commission rule with the worked example; axe light and dark on each page.

### Checkpoints
1. **Contract check and shared ground** (~1,500): every row checked and fixes in the API (`inactive_with_types`); the RateCard sheet approved by the owner, then the component change and its tests; nav, routes, data layer, `billing` namespace, error mapping, signal and toast; locked page tests red.
2. **Rates** (~1,800): «الحسابات» home, the board's strip, «أسعار الصرف» with every state; their page tests green.
3. **Settings and the price list** (~2,000): «إعدادات الفوترة», «الأسعار والخدمات», the type form's service; their page tests green.
4. **Commission, journeys and review** (~900): «عمولة الأطباء», the journeys, screenshots against the real backend compared with the drawings, the design-system sync of RateCard, the reviewer.

## From A-06-01 (checkpoint 3, 2026-12-11)
- Drawings: `A06Rates` (the strip on A-05's board and the card on «الحسابات»), `A06RateAdmin`, `A06Settings`, `A06PriceList`, `A06Commission` (each with `…Tablet`); the «الحسابات» home and its nav item.
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): every row of those screens; the worked commission example and the cross rate and quick conversion on the client.
- Spec criteria on screen: 1–8, 10, 29, 32, 34, 50–53; improvements 1, 2, 3 (toast), 19, 20.
- Components: RateCard and Icon (A-06-09).

## Plan decisions (2026-12-14)
- OD-209: one slice above the budget, four checkpoints (as OD-198, OD-200, OD-204, OD-207).
- OD-210: RateCard gains a per-tile `state` and `clinicRate`; sheet first, synced last (ADR-0040).
- OD-211: the API refuses an inactive service created or saved with appointment types (`inactive_with_types`); the form disables the field and says why.
- «بانتظار الدفع اليوم»'s «دفع» and the «صندوقي» tile's link wait for the screens they open (A-06-11a, A-06-12); here the rows and the tile are read only.
- Taken from the backlog: A-06-09 N4 (OD-210), A-06-04a N6 (OD-211). Left there: A-06-09 N7, OD-199, OD-203.
- T1: no second-session critique.

## Tests written first (locked at checkpoint 1)
| Criteria | Test |
|---|---|
| 5–7, 34, 50; improvements 1–3 | «الحسابات» page tests per state: fresh, a rate later today, stale, none today with the last rate struck through, none for three days, Azaz (TRY, USD only), a branch rate with the clinic's beside it; cross rate and «تحويل سريع» from `@shifa/money` (no float); the «صندوقي» tile without amounts; «بانتظار الدفع اليوم» rows; the board's strip; the `billing.rates` signal refetches and shows the toast |
| 5–8, 34, 50; improvement 19 | «أسعار الصرف»: history pages and `changePct`; entry with split, later today, branch override and its end; `give_above_receive`, `old_pound` (no confirm offered), `large_change` with a required reason, `not_today`, `currency_off`, `branch_not_held`, `no_branch_override`; denied for reception; hidden offline and in support |
| 1–4, 32, 52 | «إعدادات الفوترة»: read, save, each validation reason by its field, `currency_in_open_session` with the cashiers' names, `stale` drawn at once, base change and `base_locked`, expense categories (add, rename, archive, restore, `max_categories`, `name_taken`); denied for the accountant; read only in support |
| 10, 51; improvement 20 | «الأسعار والخدمات»: search in the body (no text in the URL), filter, create, edit, `name_taken` / `code_taken` with the link, `branch_price_currency`, `price_required`, `inactive_with_types`, `moved[]`, `stale`, history, `draftsAffected`, deactivate; the type form's service |
| 29, 53 | «عمولة الأطباء»: list, «بلا قاعدة» with collections, new rule with each lab option, `pct_range`, `before_month_start`, the worked example's figures |
| OD-211 | API: `POST` and `PUT /billing/services` with `active: false` and types → 400 `inactive_with_types`; contract test |
| OD-210 | RateCard: a mixed day (one tile stale, one fresh), `clinicRate` beside «سعر الفرع», both directions, axe |
| Journeys | Rate entry to the board's strip and toast; settings and base; price, branch price and type link; commission rule |

Estimated hand-written lines: ~6,200 (budget ~4,000; above it by the owner's choice, OD-209). Re-estimated 2026-12-14 against the built API: shared ground ~700, home and strip ~600, «أسعار الصرف» ~800, «إعدادات الفوترة» ~800, «الأسعار والخدمات» ~850, «عمولة الأطباء» ~450, page tests and journeys ~1,750, RateCard and the API fix ~250 (A-04-08, the nearest settings slice, built ~4,900 for four pages).

## Contract check
Checked 2026-12-14 against the built routes, their contract tests and `fixtures/responses.json`; every row of `A06Rates`, `A06RateAdmin`, `A06Settings`, `A06PriceList` and `A06Commission` matches, with these notes:
- **Fixed in the API:** `POST` and `PUT /billing/services` refuse `active: false` with appointment types: 400 `validation_failed`, `body.appointmentTypeIds`, `reason: inactive_with_types` (OD-211; `apps/api/test/billing/services-inactive.test.ts`, contract fixture, Dart enum).
- `RatesNow.rates[]` carries `state`, `current`, `clinicRate`, `lastRateBeforeToday`; `next[]` holds the rates later today (A-06-03).
- `old_pound` names the previous rate at the envelope's top level (`error.previous`), not in the issue; `large_change` carries `changePct` and `confirmPct` at the top level too.
- `ServiceChange` also has `branchId` (an extra field; the screen may ignore it).
- `PUT /billing/settings` can also answer 409 `setting_locked` (the settings cascade's `writeClinicValue`), not listed in its row: the screen maps it like the A-02 settings.
- «صندوقي»'s last receipt time is the newest `sale` movement of `GET /billing/sessions/mine` (no separate field).
- `UnpaidInvoiceItem.patient.fileNumber` is an integer.
- `currency_in_open_session` gives `sessionIds` only; the cashiers' names come from `GET /billing/sessions?branchId&date` (`billing.cash.approve`, which the owner holds).

## Plan deviations
- English words are not added: `@shifa/i18n` holds `ar` only in Release 1 (OD-16); the `billing` namespace is Arabic.
- The history and «بانتظار الدفع اليوم» are plain tables, not DataTable: short lists with no sort, selection or column menu; the drawing's look is kept with tokens.
- The page tests for «إعدادات الفوترة», «الأسعار والخدمات» and «عمولة الأطباء» are written test-first at their own checkpoints (3, 4), each red before its page.
- The session's branch is `claude/confident-mayer-w57qj3` (cloud session), not `feat/A-06-10-…`.
- RateCard sheet `A06SheetRateCard` (mixed day, mixed none, clinic rate, dark) approved by the owner on 2026-12-14.
- «إعدادات الفوترة»: the save button reads «حفظ» at every count; the unsaved-changes notice names the changed parts (the drawing counts them in the button, «حفظ التغييرين»). A cash unit refused (`cash_unit`) is shown under that currency's field.
- «الأسعار والخدمات»: deactivating a service with types sends `active: false` alone (the API unlinks its types, OD-211); the types field is off with «تُفكّ أنواعها عند الحفظ». The list keeps the previous results while a new search answers (250 ms after typing stops).
- The type form's service line shows a deactivated service's name with «خدمة غير فعّالة»; it reads `GET /billing/services/:id` only with `billing.setup.manage`.
- «عمولة الأطباء»: the date rule («تبدأ من يوم انضمامه أو بعده» / «من أول الشهر الحالي أو بعده») is a caption under «يسري من», since the DatePicker's hint gives way to the chosen date's confirmation. The doctors' list is a plain table (no sort or selection), each name a button that opens its rule; the worked example is a list of rows that wrap at narrow widths.
- Card titles are level-2 headings under the page's h1 (axe `heading-order` in the journeys); the drawings draw them at the same size.
- The price list's cells do not wrap (the table scrolls sideways beside the open form at 1440 px); the drawing's table is wider without the form.
- A support session has no branch and no membership: the billing frame reads the clinic's active branches (`GET /branches`) and the clinic's name from the grant (review B2); the branch a clinic-wide session picks is kept per clinic and person (or grant).
- The thirteenth seeded clinic is the journeys' (`e2e/scripts/seed.ts`); its doctor accepts the invitation in `beforeAll`, since commission lists active doctors only.

## Locked test changes
- `packages/ui/src/rate-card/rate-card-tiles.test.tsx`: `el.dataset.state` read through a `stateOf()` helper (`getAttribute('data-state')`): a type-check fix only (TS4111), no assertion changed (OD-148).
- `packages/web-shell/test/a06-rates.test.tsx` «asks about the old pound»: the fake answer now has the API's shape (`details[0]` with `code: custom`, `reason: old_pound`; `previous` at the envelope's top level, as `rates.service.ts` and its contract test send it); it had put the reason in `code` and `previous` inside the issue. No assertion changed (OD-148).
- `packages/web-shell/test/a06-settings.test.tsx` and `a06-services.test.tsx` «stale»: the fake 409 now nests who saved in `error.stale` (`{ updatedAt, updatedByName }`), as `ApiError.stale` sends it (`apps/api/src/platform/errors.ts`); it had put them at the envelope's top level, so the pages read the wrong place (review B1). No assertion changed (OD-148).

## Stopped at
Checkpoints 1–4 done: «عمولة الأطباء» (test `a06-commission` first and locked), the five journeys, screenshots compared, the reviewer's blocking findings fixed. Next: the PR's CI and merge.

## Evidence
- `pnpm verify:e2e` (fast + journeys) on the final tree, 2026-12-14: `format`, `instructions`, `lint-root`, `scripts-test`, `file-length`, `pub-get`, `drift`, `typecheck+lint+test` PASS; `e2e` 71 passed, 1 failed: `clinic-web-a05-board.spec.ts` › "(2) a walk-in, then an emergency goes first" (a journey this slice does not touch; it passed on the two runs before on the same code, logged as a flake in `docs/backlog.md`). The five A-06-10 journeys (`clinic-web-a06-setup.spec.ts`) passed on every run of the final code.
- Earlier runs on this branch: `pnpm verify` failed on `instructions` only (`e2e/CLAUDE.md` 4,140 bytes; shortened to 3,999); a `verify:e2e` run caught the rates page's loading box (`aria-prohibited-attr`, now `SkeletonGroup`) and a phone repeated by a shared seed (409 on consume; the journeys now have their own seed); `clinic-web-a05-after-sync` › "(2) the A4 day list" failed once (flake, logged).
- Page tests: `pnpm --filter @shifa/web-shell exec vitest run test/a06` 10 files, 95 tests passed (with `a06-parse`); the web-shell suite 1273/1273 at checkpoint 4's commit.
- Isolation suite: not touched (no table, route or policy added; the API change `inactive_with_types` is covered by `apps/api/test/billing/services-inactive.test.ts`).
- Screenshots (Arabic RTL, light and dark, 1440 px, real backend): `a06-rates-first`, `a06-rates-large-change`, `a06-board-strip`, `a06-billing-home`, `a06-settings`, `a06-services-new`, `a06-services`, `a06-commission`, `a06-base-change`, compared with `A06Rates`, `A06RateAdmin`, `A06Settings`, `A06PriceList`, `A06Commission` and the RateCard sheet; differences fixed (the worked example's rows, the price list's wrapping cells) or explained under "Plan deviations". Kept outside the repository (`E2E_SHOTS`).
- Design system: `pnpm design-system:build` written for RateCard (OD-210); the publish to the Shifa Design System waits for the owner to start it (`docs/process/ui-screenshots.md`).
- Reviewer findings fixed: B1 (who saved read from `error.stale`), B2 (support sessions: branches from `GET /branches`, the clinic's name from the grant), B3 (an emptied cash unit no longer crashes «إعدادات الفوترة»; units compared as decimals), N1 (a typed «15,000» is fifteen thousand, never 15; `a06-parse`). Deferred to backlog: N2–N7.

## Notes for the next session
None: the slice is complete; A-06-11a reuses `src/billing/` (data layer, errors, frame, i18n namespace).
