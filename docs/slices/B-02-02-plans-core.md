# B-02-02 API: treatment list, plans, offers and answers at the clinic

Status: Planned · Tier: T0 (money, clinical records, permission keys, RLS) · PR: waits for the owner (new permission keys) · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 1–15, 24 · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-02 · Requirements: DEN-28 to DEN-30, DEN-33, BIL-16
Needs: B-02-01.

## Goal
A dentist can turn planned teeth into a numbered, priced offer, and a member can record what the patient accepted.

## Plan
1. `packages/dental-plans`: what fits a record, the state table of criterion 10, held records, totals per currency, the spread of a discount, printing order. Pure, used by server and screens.
2. Database (expand): dental details of a service, plans, items, offered versions, answers; append-only versions and answers; FORCE RLS, isolation cases, export classification.
3. The treatment list: Shifa's ready list without prices, picking, many prices at once, a currency in use refused.
4. Plans: from the chart, by hand, second plan, alternatives, discounts and their limit, taking over, conflict, offering with the issued document `dental_offer`, answers with a signature, stopping what is not charged, extraction of a planned tooth, merge of charts.
5. `dental_offer` on every route of A-08 (contract, "The two new kinds of paper").
6. Keys `dental.plans.view` and `dental.plans.accept` with their defaults.

Tests written first: the state table with its freed records; a property test that spread discounts add up in each currency; price list changed after acceptance; last day; a new version asks only about what changed; one record in one plan under two writers; answers of three values (24); print goldens; isolation.
Estimated hand-written lines: ~8,000. Parts: list and plans; offers, answers and print.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
