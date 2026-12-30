# B-03-01 Design slice: safety questions, examination, root canals, surgery and handouts, drawn and with their contract

Status: In progress (specs approved 2026-12-30) · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge after the owner's approval · Branch: `docs/B-03-01-design`
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), [B-03b](../specs/dental/B-03b-root-canal.md), [B-03c](../specs/dental/B-03c-surgery-and-handouts.md) · Requirements: DEN-23, DEN-26, DEN-44, DEN-45, DEN-50, DEN-53, DEN-56, CLN-17

## Goal
The owner tries every screen of B-03 as a working prototype and approves it, with a contract the API slices build without asking.

## Plan
1. **Checkpoint 1**: the safety questions, the page before an operation, the examination with jaw joint and tooth wear.
2. **Checkpoint 2**: tooth tests, the root canal over three visits, finishing and stopping, «بدأ» on the mouth, in the plan and at reception; the surgery note.
3. **Checkpoint 3**: handouts in the clinic and in the patient app, the clinic's texts, dental prescription templates, admin web; and the slice list, counted again.
4. **Contract**: `docs/specs/dental/B-03-screen-contract.md`. Each row of the specs' tables "Where it crosses other parts" gets an owner slice and a test, because the [audit of B-02](../audits/B-02-2026-12-30.md) found its faults between the slices.

The drawings go on in the prototype of S8 (`spikes/s8-charts/prototype`, a new mode), as B-01-01 and B-02-01 did. `critic` before each checkpoint, `reviewer` on the contract.

## Slices that follow (estimates until the drawings are approved)

| Step | Slice | What a clinic gets | Tier | Lines |
|---|---|---|---|---|
| 1 | B-03-02 API: coded answers in the template engine (ADR), safety questions, risks and chips, examination | nothing to see yet | T0 | 7,500 |
| 2 | B-03-03 API: tooth tests, root canals, surgery note; the one question before an operation; «بدأ» in the plan and at reception; «بدأ ولم يكتمل» in the mouth and in the patient's copy; a root piece on the chart and its removal | nothing to see yet | T0 | 8,000 |
| 2 | B-03-04 Screens: safety questions, the page before an operation, examination; the questions' list and review in admin web | patients asked and examined | T0 | 7,000 |
| 3 | B-03-05 API: handouts as papers and in the app, clinic's texts, dental templates, lists | nothing to see yet | T0 | 5,000 |
| 3 | B-03-06 Screens: tooth tests, root canals, surgery note | canals and extractions documented | T0 | 7,500 |
| 4 | B-03-07 Screens: handouts, templates, their lists in admin web; the patient app's page | instructions on paper and in the app | T1 | 6,000 |
| 5 | Audit of B-03 (`/audit-phase`), first across the parts, then each | | | |

About 41,000 lines in six build slices after this one. Slices of one step may run side by side: one is the API with its schema and contract, the other the clinic web on the API of the step before. B-03-04 draws the page before an operation from B-03-02's answers; the question itself is asked by B-03-03's write, and B-03-06 joins the two.

No permission key is added, and every migration only adds, so no pull request of these waits for the owner by the present list.

## Decisions
The order: the questions first, because canals and surgery ask for them.

Checkpoint 1, drawn and waiting for approval:
- 25 questions, 27 for a woman, in six groups; pregnancy and breastfeeding are asked anew at every visit, and no press confirms them.
- An answer never replaces what stood in the file. Another name stands beside the old one, which only a doctor ends, with a reason; a severe allergy never turns mild by an answer.
- Answers of another day are «known», shown with their day; only today's count as confirmed. «لا تغيير» waits for the name of who answers, and for an answer about a medicine prescribed here after a "no".
- Who answers for the patient has a name and a relation; without them the page before an operation says «دون اسم من أجاب».
- An INR slip carries only its day, so it counts as old as it can be: yesterday's is 47 hours.
- The jaw joint asks for a look on any yes, or an opening under 35 mm in an adult. It is no diagnosis.
- A finding is finished when it is said whether, and when, it is looked at again; until then an old one keeps waiting.
- An examination made offline and refused is taken into today's visit beside today's own examination, never into it.
- `AlertChip` of `@shifa/ui` needs a kind for each new danger (B-03-04).

## Locked test changes
None.

## Stopped at
Checkpoint 1 is built in `spikes/s8-charts/prototype/src/care/` (`vite build --mode care`, one file) and waits for the owner. `e2e/tests/b03-drawings.spec.ts` is temporary: it opens the drawings in CI's browser and is removed before the merge.
