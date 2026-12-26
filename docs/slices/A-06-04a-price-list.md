# A-06-04a Price list, branch prices and the appointment type's service

Status: Done (#261, 2026-12-12) · Tier: T0 · Branch: `feat/A-06-04a-price-list`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 10, 51, 33 (settings changed) · Requirements: BIL-12, SCH-05, PLT-03 (branch prices)

## Goal
The owner keeps the clinic's services with a price in one currency, a price per branch and the appointment types that start with each; reception finds them quickly when invoicing.

## Plan
1. Contracts — services, branch prices, the price history, the type link.
2. Database — `service` and `service_branch_price` (FORCE RLS, isolation cases), an append-only `service_price_event` for the history, `appointment_type.default_service_id` (expand on A-04's table); unique active names and unique given codes per clinic.
3. API — `POST /billing/services/search` (text in the body), `GET /billing/services` (branch price applied), `GET/POST/PUT /billing/services/:id` (`billing.setup.manage`); deactivate, never delete; a currency change clears the price and branch prices; linking a type moves it from another service. (`GET /billing/services/frequent` moved to A-06-04b: OD-194.)
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Split from the planned A-06-04 at A-06-01 checkpoint 3 (owner, 2026-12-11) so each half stays within the line budget. The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: API tests of branch price, unique names and codes, currency change, deactivation, the type link moving, the price history; permission matrix; isolation cases; audit rows. (Frequent services: A-06-04b, OD-194.)
Estimated hand-written lines: ~1,900 (budget ~4,000; set at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الأسعار والخدمات» (every row), «أضف خدمة» and the frequent chips of «الفاتورة», the appointment-type link and A-04's type read gaining `defaultServiceId` (analysis 2, item 3).
- Spec criteria added: 51 (gaps 47–52); improvements 6 (frequent services) and 20 (price history).
- Components: none.

## Built
- **Decisions during the build.** OD-194 (owner, 2026-12-12): the frequent services route and the counts that read invoice lines (`usedCount`, `draftsAffected`) move to A-06-04b; here `usedCount` and `draftsAffected` answer 0. Recorded in the contract and in the A-06-04b slice file.
- **Gaps answered while building (reported to the owner; for A-06-10 to show on «الأسعار والخدمات»):**
  - A deactivated service no longer starts any appointment type: its type links are cleared, so a type never opens an invoice with an inactive service; reactivating it does not bring them back.
  - A currency change's history row (`currency`, the price before and after) stands for the branch prices it clears; new branch prices sent with the change get rows of their own.
  - The branch list (`GET /billing/services`) answers a `BranchService` (the applied price and `priceSource` only, never other branches' prices); every save answers `ServiceSaved` (`moved[]` on create too, since a new service can take types from another).
  - Codes are unique whatever their case and state (an inactive service keeps its code); active names are unique after folding, as A-04's type names.
  - A save that changes nothing keeps the version and writes no history or audit row.
- **Contracts** (`packages/contracts/src/billing-services.ts`): `Service`, `ServiceDetail`, `ServiceSaved`, `ServicePage`, `BranchService(List)`, `ServiceChange`, the requests; error code `code_taken`; `ErrorBody.serviceId`, `serviceCode`; validation reasons `branch_price_currency`, `price_required`, `branch`, `appointment_type`; `AppointmentType.defaultServiceId` (A-04's read, analysis 2 item 3).
- **Database** (expand only): `20261212151223_a06_price_list` (tables `service`, `service_branch_price`, `service_price_event`; `appointment_type.default_service_id` nullable with its composite foreign key and index) and `20261212151227_a06_price_list_policies` (ENABLE + FORCE RLS, tenant policies, grants: `service` no DELETE, `service_price_event` append-only). A branch price's key is `(tenant_id, service_id, currency)` → `service (tenant_id, id, currency)`, so the database itself refuses a branch price in another currency. Rollback: drop the policies and grants; the tables and the column go with a contract migration.
- **API**: `BillingServicesController` and `BillingServicesService` (billing module); the type link through the scheduling module's surface (`service-links.ts`: `activeTypeLinks`, `typesOfServices`, `linkServiceTypes`), which never changes a type's `updated_at`. Audit `billing.service_created` (currency, active, counts) and `billing.service_changed` (currency and the kinds changed); no name, code or amount.
- **Tests**: `apps/api/test/billing/services.test.ts`, `services-changes.test.ts` (locked); isolation cases `packages/db/test/isolation/cases/service.ts`; privileges, classification, route matrix, support matrix, table access; fixtures for the new responses and `code_taken`. `packages/db/test/privileges.test.ts` passed 400 lines: shifa_auth's and shifa_platform's rows moved to `privileges.expected.ts`, unchanged.

## Locked test changes
- `services-changes.test.ts`: the stale check read `expect.any(String)` inside `toMatchObject`, which lint refuses (unsafe `any`); changed before locking to read the name's type. No assertion loosened.

## Stopped at
Built, reviewed and fixed 2026-12-12; PR open.

## Evidence
- `pnpm verify` (affected since `main`): every step passed except e2e, where 66 passed and 1 failed: `clinic-web-a05-board` (2), the realtime walk-in, an A-05 journey this slice does not touch. Run alone, that spec passed 6/6; an earlier run failed `clinic-web-a05-after-sync` instead (flaky, noted under Found).
- API: `vitest run test/billing` 8 files, 75 tests passed (the 21 locked slice tests, the four review cases in `services-review.test.ts`); `test/scheduling`, `test/architecture`, `test/support-access`, `test/contract` passed.
- Database: isolation, architecture, privileges and schema-key suites 203 passed. Red phase: all 21 slice tests failed with 404 before the build.
- Screenshots: none (API slice; the screens are A-06-10).
- Reviewer findings fixed: a deactivation now clears archived types' links too (restoring the type no longer brings back an inactive service); a name that folds to nothing or past 60 answers 400, not 500; an archived branch's price is hidden from the view and kept as it is on save; a branch price past 15 digits answers 400 `too_big` (security review N1, API side); the index of a refused type is the one sent; tests added for these and for a branch listed twice and a PUT that moves a type.
- Deferred to `docs/backlog.md` («From A-06-04a»): the audit trail and version of the service a type moves away from; database checks for the price cap; an inactive service created with types; the toggle cases of the branch list.
- Security review: no blocking findings.

## Notes for the next session
<only what is needed to resume>
