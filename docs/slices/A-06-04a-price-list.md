# A-06-04a Price list, branch prices and the appointment type's service

Status: In progress · Tier: T0 · Branch: `feat/A-06-04a-price-list`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 10, 51, 33 (settings changed) · Requirements: BIL-12, SCH-05, PLT-03 (branch prices)

## Goal
The owner keeps the clinic's services with a price in one currency, a price per branch and the appointment types that start with each; reception finds them quickly when invoicing.

## Plan
1. Contracts — services, branch prices, the price history, the type link.
2. Database — `service` and `service_branch_price` (FORCE RLS, isolation cases), an append-only `service_price_event` for the history, `appointment_type.default_service_id` (expand on A-04's table); unique active names and unique given codes per clinic.
3. API — `POST /billing/services/search` (text in the body), `GET /billing/services` (branch price applied), `GET /billing/services/frequent`, `GET/POST/PUT /billing/services/:id` (`billing.setup.manage`); deactivate, never delete; a currency change clears the price and branch prices; linking a type moves it from another service.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Split from the planned A-06-04 at A-06-01 checkpoint 3 (owner, 2026-12-11) so each half stays within the line budget. The "From A-06-01" section below lists the contract rows, criteria and components.

Tests written first: API tests of branch price, unique names and codes, currency change, deactivation, the type link moving, the price history, frequent services; permission matrix; isolation cases; audit rows.
Estimated hand-written lines: ~1,900 (budget ~4,000; set at A-06-01 checkpoint 3, 2026-12-11).

## From A-06-01 (checkpoint 3, 2026-12-11)
- Contract rows ([contract](../specs/billing/A-06-screen-contract.md)): «الأسعار والخدمات» (every row), «أضف خدمة» and the frequent chips of «الفاتورة», the appointment-type link and A-04's type read gaining `defaultServiceId` (analysis 2, item 3).
- Spec criteria added: 51 (gaps 47–52); improvements 6 (frequent services) and 20 (price history).
- Components: none.

## Stopped at
Planned 2026-12-11; waits for A-06-03.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
