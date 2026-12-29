# B-02-02 API: treatment list, plans, offers and answers at the clinic

Status: Done · Tier: T0 (money, clinical records, permission keys, RLS) · PR: #418, waits for the owner (new permission keys) · Branch: the thread's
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

## Design
[Dental plans](../architecture/dental-plans.md), written before the first line.

## Decisions
- **The plan's critique** (a fresh agent, before the first line): 14 findings, 12 taken into the design. Not taken: a treatment row without an offer (B-02-07 can allow it when it writes the first one), and today's price for an unchanged treatment when a new version has a later last day: the clinic promised the price until the last day and the dentist sees it before offering again.
- **A discount above the limit** is saved by a dentist who holds `billing.discount.above_limit`; the owner can give it to one member on the team screen. An owner who is no dentist cannot approve inside a plan: no such step was drawn.
- **What the contract left open,** added to its rows: `seen[]` on the offer (the price of each treatment as the member saw it; none is stored in a draft), 409 `currency_off` on an answer, `discountReasonCode` on the save (A-06's reason above the limit), `again` on a treatment (the drawing's «أعد عرضه على المريض»), `branchId` on the read (whose prices `treatments[]` has), `mayWrite` in its answer. The answer's response is `plan` or `desk`, one of them null.
- **`day` of the paper's preview** is the last day it will print.
- **An accepted treatment is not edited:** it is stopped, and another is added (a 11, 12).
- **A record planned as «يُحال»** (sent elsewhere) is not offered to a plan.
- **A treatment without a record** is one counted by mouth or visit; every other one needs its planned record, as drawn.
- **Neither new key is sensitive:** the spec gives them by role, and a switch for each member has no drawing.
- **A refused treatment of a freed plan** taken back when another plan holds its tooth answers 409 `record_held`; when only the rest of its plan waits again, the plan that took the tooth keeps it.
- **The name of a plan** is no part of its offer: a new one shows at once, as a label does.
- **A paper some of whose treatments were taken off** still stands for the others and does not say so; a yes to one that was taken off is refused. Once all are off it says it is over.
- **When the recommended choice was refused or taken off,** the first one left counts, and the new paper recommends it.
- **A plan with nothing left** (all taken off or impossible, none done) reads «متوقفة»: the table of criterion 10 has no line for it.
- **The last of several choices** may stay alone when its partners were refused or left the plan: it is asked like any other treatment.
- **A guardian given for an adult** is kept as said (a patient may need one); under 18 it is required.
- **Discarding a first draft** answers 409 `stale`: there is no offer to go back to. Such a plan is stopped.
- **The clinic's list of ready treatments** needs the pack; many prices at once do not, because they also price what is no dental treatment.
- **The clinic's own treatment** is made as any service and then given its dental details with the save, as the contract has it.
- **«أوراق اليوم»** opens for `dental.plans.view` too, with offers alone: listed, counted and in the list of doctors.
- **The Dart client's size budget** rises (`scripts/drift.config.mjs`): the plans' shapes are about 60 models.

## Migrations
Both expand, nothing is deleted or rewritten: `20261229183658_b02_dental_plans` (column `service.dental`, `price_minor` null only beside `dental`; six tables; the kinds `dental_offer` and `plan_signature`) and `20261229183659_b02_dental_plans_policies` (FORCE RLS, grants, guards). Going back: the code of before runs on the changed schema as long as no service waits for its price; the tables stay.

## Locked test changes
None was locked. One older test changes with the approved contract: `clinical/prints.test.ts` said «أوراق اليوم» is closed to reception and the owner without the print key; they now get offers alone, and the test says that no other paper is listed or counted. Lists of what exists gained the new rows (keys, grants, paths, settings, foreign keys, table access, what a support session reads).

## Stopped at
Built and reviewed. The merge waits for the owner. Next: B-02-03 (screens) and B-02-04 (the app's API), when he says so.

## Evidence
- Tests: rules 80; database 1,421; API of this slice 72 on a real database and file store; older API suites the change touches about 1,960; contracts 654, TypeScript client 621, Dart client 618; print 94 with the offer's goldens beside its approved drawing.
- `reviewer`, two parts at `d932bea0`: 13 findings (none blocking, two high: an offer within the limit could not be offered again because its rounded discount was measured anew; an acceptance could not be taken back once another plan had a refused tooth). `security-reviewer`, two parts at `d932bea0`: 9 findings (one blocking: a repeated command read the plan without a trace; two high, the same one: an approved discount covered any amount). Fixed in `c07ee982`, each with a test, but for two, which are decisions here or in the backlog: the plan's name, and repeated billing commands.
- Second look at `c07ee982`: both reviewers of the second part, no findings; the first part, two ways past the limit through one total's discount after another and through choices, fixed in `e22b12b5` and looked at once more: closed, with a narrower case of choices in two currencies, fixed after it with a test and not looked at again (two rounds are the most).
- Not checked: a load of many clinics; a real tablet's signature; the printed paper on a real printer.
