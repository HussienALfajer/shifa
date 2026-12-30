# B-03-01 Design slice: safety questions, examination, root canals, surgery and handouts, drawn and with their contract

Status: Done (#433, 2026-12-31) · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge after the owner's approval · Branch: `docs/b-03-01-design-dp6hst`
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), [B-03b](../specs/dental/B-03b-root-canal.md), [B-03c](../specs/dental/B-03c-surgery-and-handouts.md) · Requirements: DEN-23, DEN-26, DEN-44, DEN-45, DEN-50, DEN-53, DEN-56, CLN-17

## Goal
The owner tries every screen of B-03 as a working prototype and approves it, with a contract the API slices build without asking.

## Plan
1. **Checkpoint 1**: the safety questions, the page before an operation, the examination with jaw joint and tooth wear.
2. **Checkpoint 2**: tooth tests, the root canal over three visits, finishing and stopping, «بدأ» on the mouth, in the plan and at reception; the surgery note.
3. **Checkpoint 3**: handouts in the clinic and in the patient app, the clinic's texts, dental prescription templates, admin web; and the slice list, counted again.
4. **Contract**: `docs/specs/dental/B-03-screen-contract.md`. Each row of the specs' tables "Where it crosses other parts" gets an owner slice and a test, because the [audit of B-02](../audits/B-02-2026-12-30.md) found its faults between the slices.

The drawings go on in the prototype of S8 (`spikes/s8-charts/prototype`, a new mode), as B-01-01 and B-02-01 did. `critic` before each checkpoint, `reviewer` on the contract.

## Slices that follow (counted again with everything drawn; approved by the owner on 2026-12-31)

| Step | Slice | What a clinic gets | Tier | Lines |
|---|---|---|---|---|
| 1 | [B-03-02](B-03-02-safety-core.md) API: coded answers in the template engine (ADR), safety questions, risks and chips, their list in the platform | nothing to see yet | T0 | 7,000 |
| 2 | [B-03-03](B-03-03-examination-core.md) API: the examination, findings to look at again, jaw joint, tooth wear, an examination refused after it was offline | nothing to see yet | T0 | 4,500 |
| 2 | [B-03-04](B-03-04-ui-safety.md) Screens: safety questions, chips everywhere, answers on the file; the questions' list and review in admin web | patients are asked | T0 | 6,500 |
| 3 | [B-03-05](B-03-05-canal-core.md) API: the one question before an operation, tooth tests, root canals, «بدأ» in the plan, at reception, in the mouth and in the patient's copy | nothing to see yet | T0 | 8,000 |
| 3 | [B-03-06](B-03-06-ui-examination.md) Screens: examination, jaw joint, tooth wear, findings on the chart and on the file | patients are examined | T0 | 5,500 |
| 4 | [B-03-07](B-03-07-surgery-core.md) API: surgery note, every other surgery, a root piece and its removal | nothing to see yet | T0 | 4,500 |
| 4 | [B-03-08](B-03-08-ui-canals.md) Screens: the page before an operation, tooth tests, root canals | canals are documented | T0 | 8,000 |
| 5 | [B-03-09](B-03-09-handouts-core.md) API: handouts as papers and in the app, the clinic's texts, dental templates, their lists | nothing to see yet | T0 | 5,000 |
| 5 | [B-03-10](B-03-10-ui-surgery.md) Screens: surgery note, every other surgery, stitches | extractions are documented | T0 | 5,000 |
| 6 | [B-03-11](B-03-11-ui-handouts.md) Screens: handouts, the clinic's texts, dental templates, their lists in admin web | instructions on paper | T1 | 6,000 |
| 6 | [B-03-12](B-03-12-ui-patient-app.md) Patient app: instructions among «ملفي» | instructions in the app | T1 | 2,500 |
| 7 | Audit of B-03 (`/audit-phase`), first across the parts, then each | | | |

About 62,500 lines in eleven build slices. The first estimate was 41,000 in six. Two things changed it: the nine slices of B-02 were estimated at 57,500 and measured 83,000 with `scripts/lib/pr-size.mjs`, and the drawings of B-03 are 1.4 times as large as those of B-02. Slices of one step may run side by side: one is the API with its schema and contract, the other a client on the API of an earlier step.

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

Checkpoint 3, approved by the owner on 2026-12-31:
- The texts speak in names of actions, never in orders to a man, and every line of «ما يجب تجنبه» carries its own "no", so that it cannot be read as advice when the heading has scrolled away.
- Three things never wait for the clinic to open: breathing or swallowing, bleeding while nobody answers, swelling that reaches the eye or the neck. They stand in Shifa's texts after a work, on paper and in the app alike. A clinic's own text gets only the clinic's phone, and the editor says so.
- Taking a paper back is A-08's cancelling: for the wrong patient it leaves the app by itself (A-11b 70), for any other reason it stays there marked, and reception asks for the printed one (A-08 56). A cancelled text is not ticked again and loses its personal line; after "wrong patient" it is not offered again in that visit.
- A paper is said to be printed only after somebody says that it came out (A-08 43).
- «تعليمات للمريض» stands on the message after «تم اليوم», in the session box of a canal and at signing.
- Without an account the paper waits for one, as a plan does.
- Dental templates stand before the general ones for a dentist, and do not exist for another specialty or a child. A template that holds a drug of a recorded allergy says so before it is taken.
- An aspirin a doctor prescribed before stays; for pain nobody takes any painkiller but the clinic's. For a child: none for pain.
- The page is offered after a finished canal and between its sessions too, each with its own text.
- The lists of the admin web are opened by a second press after the review; the templates cannot be opened while the drug list is hidden (A-08 58).

## Locked test changes
None.

## Checks
193 tests of the prototype; every state drawn and 46 paths through them pressed by a script; CI's browser at two sizes, light and dark: nothing wider than its box, no control over another, contrast. What it still named is the plan's panel of B-02-01 and the back button of the app's header, both drawn before. `critic` twice for each checkpoint, on the code, since there were no pictures; `reviewer` on the contract, 15 findings, all applied. Nobody has seen the screens in a picture, and no dentist or pharmacist has read the texts, the sentences beside a risk or the templates.

## Stopped at
Done. The owner asked on 2026-12-31 to finish the drawings and start nothing after them: B-03-02 begins on the owner's word.
