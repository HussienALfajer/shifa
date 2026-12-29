# B-02-01 Design slice: treatments, plans, money and consents, drawn and with their contract

Status: Done · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge after the owner's approval · Branch: `claude/project-thread-ifp3j7`
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), [B-02b](../specs/dental/B-02b-charging-and-installments.md), [B-02c](../specs/dental/B-02c-consents.md) · Requirements: DEN-27 to DEN-33, BIL-16, CLN-22, PAT-25

## Goal
The owner tries every screen of B-02 as a working prototype and approves it, with a contract the API slices build without asking.

## Plan
1. **Checkpoint 1**: treatments and prices, the plan, the offer and its print, the patient's answer, reception.
2. **Checkpoint 2**: «تم اليوم» with its price, installments, the account, stopping, the review list; consents, the page the patient holds, the texts and their reviews.
3. **Checkpoint 3**: «خطة العلاج» in the patient app, and the slice list.
4. **Contract**: [B-02-screen-contract.md](../specs/dental/B-02-screen-contract.md).

## Sources
Phases and alternatives in one plan ([CareStack](https://carestack.com/dental-software/features/treatment-planning), [Open Dental](https://opendental.com/manual/treatmentplan.html)); a view for the patient apart from the clinical one ([Dentrix Ascend](https://learn.dentrixascend.com/enhanced-treatment-plan-presentation/)); consent on a tablet understood better than on paper, but slower, and older people need help ([study](https://pubmed.ncbi.nlm.nih.gov/23484041/)).

## Decisions
- **The drawings are one more mode of the S8 prototype** (`vite build --mode plans`, `spikes/s8-charts/prototype/src/plans/`), with the real `@shifa/ui` components, as in B-01-01. Approved states are copied to [design/screens/dental-plans](../../design/screens/dental-plans/README.md).
- **Charging before consents**: the question at «تم اليوم» belongs to one write, made in B-02-07 and filled in B-02-09.
- **`packages/dental-plans`** holds the rules, apart from `packages/dental-chart`, which knows no money.

## Slices that follow
| Step | Slice | What a clinic gets | Tier | Lines |
|---|---|---|---|---|
| 1 | [B-02-02](B-02-02-plans-core.md) API: treatments, plans, offers, answers; its PR waits for the owner (permission keys) | priced offers | T0 | 8,000 |
| 2 | [B-02-03](B-02-03-ui-plans.md) Screens: treatments, plans, answer, print | the dentist offers | T0 | 7,000 |
| 2 | [B-02-04](B-02-04-release-and-reception.md) API: the app, reception, booking | | T0 | 5,500 |
| 3 | [B-02-05](B-02-05-ui-sending-and-reception.md) Screens: sending, reception | reception books | T1 | 4,000 |
| 3 | [B-02-06](B-02-06-ui-patient-app.md) Patient app: «خطة العلاج» | the patient accepts | T1 | 4,500 |
| 3 | [B-02-07](B-02-07-charging.md) API: charging, agreements, reductions, review | | T0 | 8,000 |
| 4 | [B-02-08](B-02-08-ui-charging.md) Screens: money | paid by installments | T0 | 6,500 |
| 4 | [B-02-09](B-02-09-consents-core.md) API: consents, texts, the locked tablet | | T0 | 7,000 |
| 5 | [B-02-10](B-02-10-ui-consents.md) Screens: consents | signed consents | T0 | 7,000 |

Slices of one step may run side by side: they touch different packages.

## Answers of the owner
- Checkpoint 1, 2026-12-29: approved with both additions: a treatment not decided yet stays offered, and the patient's phone beside the answers from the app (B-02a 24, 25).
- Checkpoint 2, 2026-12-29: approved.
- Checkpoint 3 and the list of slices, 2026-12-29: approved.

## Locked test changes
None.

## Stopped at
Nothing. B-02-02 starts when the owner says so.

## Evidence
- Every state opened in a browser without an error, light; the main ones in dark, on a 10-inch tablet's size, on a small phone and with large text. The flows were clicked by script: totals after each answer, stop with refund and with credit, an answer sent, changed and taken back, a signature too small, left or lost.
- `critic` once on each group: 15, 15 and 12 findings, all fixed but the ones below. The fixes were tried by script and not looked at by a second critic.
- `reviewer` on the contract: 15 findings, all taken in. The weightiest: work recorded offline must never be refused for a charge or a consent; 423 means "send later"; the patient's page reads itself after a reload; new paper kinds on every route of A-08.
- Left: the app's plan does not mark a treatment that is no longer possible until the dentist sends again.
- Not checked: a real tablet or phone, a finger or a pen, a screen reader, the clinical words by a dentist, the texts by a lawyer.
