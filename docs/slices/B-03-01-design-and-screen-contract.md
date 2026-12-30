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

Checkpoint 1, approved by the owner on 2026-12-30:
- 25 questions, 27 for a woman, in six groups; pregnancy and breastfeeding are asked anew at every visit, and no press confirms them.
- An answer never replaces what stood in the file. Another name stands beside the old one, which only a doctor ends, with a reason; a severe allergy never turns mild by an answer.
- Answers of another day are «known», shown with their day; only today's count as confirmed. «لا تغيير» waits for the name of who answers, and for an answer about a medicine prescribed here after a "no".
- Who answers for the patient has a name and a relation; without them the page before an operation says «دون اسم من أجاب».
- An INR slip carries only its day, so it counts as old as it can be: yesterday's is 47 hours.
- The jaw joint asks for a look on any yes, or an opening under 35 mm in an adult. It is no diagnosis.
- A finding is finished when it is said whether, and when, it is looked at again; until then an old one keeps waiting.
- An examination made offline and refused is taken into today's visit beside today's own examination, never into it.
- `AlertChip` of `@shifa/ui` needs a kind for each new danger (B-03-04).

Checkpoint 2, approved by the owner on 2026-12-31:
- The page before an extraction, approved in checkpoint 1, gains the right tooth (B-03c 2): number, name, side, reason and last x-ray. Every planned extraction stands there with a tick, and the button names each chosen tooth with its side. This also decides which teeth make one operation.
- A value of an earlier visit is told with its day and dentist and never looks pressed; a press is always a word of today. The same value measured again is a new value. A correction is a press of its own, with a reason.
- One press sets the state of every canal that was found; medicament, technique and sealer are said once for the canals of a state.
- A canal that was not found is never counted as filled.
- Finished in a visit is still open to the pen until signing. «تراجع عن «اكتمل»» and «تراجع عن «تم اليوم»» are buttons of their own; «تراجع» takes back what was written and nothing greater.
- Two dentists on one canal, and a consent that changed between two sessions, wait for an answer before «اكتمل». Both values stay with their authors.
- A begun canal has no «⋯» and no removal on the mouth or in the plan: it is continued, finished, stopped or closed as begun by mistake from its own page.
- After «تم اليوم» the surgery note changes neither the tooth nor the bill. A note opened by mistake is closed with a reason, as a canal is.
- Every other surgery has a note and a row of its own.

For the written contract, not drawn: the mark on an old day, in print and in the tooth's history; what an assistant may press; a surgery note or a test refused after it was made offline, which is shown as a session «لم تُربط بعد» is.

Checkpoint 3, drawn and waiting for approval:
- The texts speak in names of actions, never in orders to a man, and every line of «ما يجب تجنبه» carries its own "no", so that it cannot be read as advice when the heading has scrolled away.
- Three things never wait for the clinic to open: breathing or swallowing, bleeding while nobody answers, swelling that reaches the eye or the neck. They stand in Shifa's texts after a work, on paper and in the app alike. A clinic's own text gets only the clinic's phone, and the editor says so.
- Taking a paper back is A-08's cancelling: for the wrong patient it leaves the app by itself (A-11b 70), for any other reason it stays there marked, and reception asks for the printed one (A-08 56). A cancelled text is not ticked again and loses its personal line; after "wrong patient" it is not offered again in that visit.
- A paper is said to be printed only after somebody says that it came out (A-08 43).
- «تعليمات للمريض» stands on the message after «تم اليوم», in the session box of a canal and at signing.
- Without an account the paper waits for one, as a plan does.
- Dental templates stand before the general ones for a dentist, and do not exist for another specialty or a child. A template that holds a drug of a recorded allergy says so before it is taken.
- The lists of the admin web are opened by a second press after the review; the templates cannot be opened while the drug list is hidden (A-08 58).

## Locked test changes
None.

## Stopped at
Checkpoints 1 and 2 are approved. Checkpoint 3 is built in `spikes/s8-charts/prototype/src/give/`, beside `src/care/` and `src/canal/` (`vite build --mode care`, one file). The owner asked on 2026-12-31 that this slice be finished and nothing be started after it: the build of B-03 waits for the owner's word. `e2e/tests/b03-drawings.spec.ts` is temporary: it opens the drawings in CI's browser and is removed before the merge.
