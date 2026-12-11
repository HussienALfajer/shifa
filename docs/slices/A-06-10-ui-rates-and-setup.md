# A-06-10 UI code 1: rates and the owner's billing setup

Status: Planned · Tier: T1 · Branch: `feat/A-06-10-ui-rates-and-setup`
Spec: [A-06](../specs/billing/A-06-billing-three-currencies.md), criteria 1–10, 29, 32 on screen · Requirements: BIL-02 to BIL-10, BIL-31, BIL-32

## Goal
The owner and accountant use «أسعار اليوم», «أسعار الصرف», «إعدادات الفوترة», «الأسعار والخدمات» and «عمولة الأطباء» against the real API.

## Plan
1. Contracts — check the drawings and contract against the built API (a mismatch is fixed in the API).
2. Database — none.
3. API — fixes found by the contract check only.
4. Web — the rates card on the board and billing home, the four setup screens with every state, the appointment type's default service in A-04's type form.
5. Flutter — none.
6. End-to-end — journeys: enter and split a rate (×100 refused), set currencies and units, price a service per branch.

Contract rows and components are added in a "From A-06-01" section at A-06-01 checkpoint 3, when this plan is re-estimated.

Tests written first: page tests per state; screenshots against the real backend compared with the drawings; journeys.
Estimated hand-written lines: ~3,500 (budget ~4,000; re-estimated at A-06-01 checkpoint 3).

## Stopped at
Planned 2026-12-11; waits for A-06-01.

## Evidence
- `verify` (full): <summary line>
- Isolation suite: <summary line>
- Screenshots / recordings: <paths>
- Reviewer findings fixed: <list>; deferred to backlog: <list>

## Notes for the next session
<only what is needed to resume>
