# Spec B-03c: extraction and surgery, handouts, dental prescription templates

Status: Approved (owner, 2026-12-30) · Date: 2026-12-30 · Risk tier: T0 (clinical records, RLS, the right tooth, papers to the patient's app) · Owner: product owner
Last third of part B-03 of the [phase map](B-00-phase-map.md), after [B-03a](B-03a-safety-and-examination.md) and [B-03b](B-03b-root-canal.md). Builds on [B-01a](B-01a-dental-chart-recording.md), [B-02a](B-02a-treatments-and-plans.md), [B-02b](B-02b-charging-and-installments.md), [B-02c](B-02c-consents.md), [A-08](../clinical/A-08-prescriptions-reports-printing.md) (papers, lists, templates) and [A-11b](../patient-app/A-11b-patient-app.md) (release). Decisions: OD-17, OD-276, OD-331, OD-342.

## Goal
After an extraction the file says how it went, what was stitched and what went wrong; the patient leaves with clear instructions and the right medicines.

Requirements: DEN-50, DEN-56, CLN-17, DEN-25.

## User stories
- Dentist (طبيب الأسنان) → extraction of 38 → «قلع جراحي»، bone removed, three stitches → «تم اليوم» → «تعليمات بعد القلع» → printed, and in the patient's app.
- Dentist → a root tip stays behind → it stands on the chart and in what the patient is told.
- Patient (المريض) at night → opens the app → what to do if it bleeds, and the clinic's number.
- Dentist → «قالب: ألم بعد القلع» → two medicines filled in → the penicillin allergy is still in view.

## Acceptance criteria
The surgery note (DEN-50)
1. «ابدأ القلع» on planned extractions, one or several teeth of one operation; or «جراحة أخرى»: a treatment of the price list that has no item on the chart (draining an abscess, or the clinic's own apical surgery, however it is counted), or in words (a biopsy), always with its tooth or its place in the mouth. The page of B-03a (8) comes first, with the kind of consent that treatment needs, the general one where it is in words.
2. **The right tooth:** the teeth come from the chart and are never typed. The page names each by number and in words with its side, the reason of the extraction and its last x-ray, and the dentist confirms them once before the note opens.
3. For each tooth: simple or surgical, flap, bone removed, tooth sectioned, whole or a piece left. For the operation: anaesthesia (kind, medicine, number of cartridges), stitches (number, dissolving or not, the day to take them out), what was done against bleeding, whether it had stopped, complications (a piece of root left, sinus opened, numbness, bleeding, a neighbour tooth hurt, other) with words. Everything but the kind may stay empty, and empty is shown as not said.
4. No dose is judged: the number of cartridges is written, and the page does not suggest that a limit was checked (A-08 16).
5. **The note does not take the tooth out.** «تم اليوم» does, by the one command of B-01 and B-02, from the note, the chart or the plan. Marked elsewhere, the note is offered, not demanded. Signing points at a note whose tooth is not marked, and at an extraction taken back whose note still names it; neither stops the signature. For «جراحة أخرى» the note itself has «تم اليوم»: it marks the treatment of the plan done, or one of the price list, and charges it by B-02b's rules and through the same write, which nothing on a screen can do today ([backlog](../../backlog/from-B-02-07.md)). It is taken back in the draft as on the chart (B-02b 8). One in words charges nothing: the dentist adds a service (A-07 17).
6. **A piece of root left** goes on the chart as «بقايا جذر» at the extracted tooth, by one press from the note. The chart refuses that today (`no_tooth`) and learns it: the piece is recorded together with the extraction or after it, never before, for an extraction ends what stood there. It is named when an implant or a bridge is planned over it, and is told in the explanation and in the patient's copy. **Taking it out later** is an extraction at that place, which the chart refuses today too and allows only while a piece is there: planned or done, with its consent, charge and undo like any other. It ends the piece; the first extraction keeps its day.
7. The charge stays the plan's. When the note says surgical and the charged treatment is the simple one, or the other way round, this is said, and the price changes only by B-02's own ways.
8. Stitches that must be taken out have a day, which offers the follow-up of A-07 (18). Until a visit says «أزيلت القطب» the file shows them as still in. Dissolving ones ask for nothing.
9. Kept with the visit, locked by signing, corrected by an addendum that names the note. A visit with only a surgery note is not empty anywhere. Its lines go into the visit's note on a press.

Handouts (DEN-56)
10. A platform list of about eight texts, in plain Arabic: after an extraction, after one for a child, after surgery with stitches, between two sessions of a root canal, after a root canal, after deep cleaning, after whitening, brushing and care. Claude drafts them; they stay hidden until a dentist has reviewed them. A clinic writes its own from the first day, and its own comes first (as B-02c 3).
11. Shifa's texts of an operation say what is normal, what is not, and when to call, and that no medicine another doctor prescribed is to be stopped. The page adds the clinic's phone to every text. A clinic's own text has the same parts as fields, and an empty one is pointed out.
12. Each treatment of the list may name its handout; Shifa's suggestion can be changed by the owner. After «تم اليوم», after a session and at signing, those of the visit are offered together. The dentist may add a line (≤ 500 characters). Nothing is given by itself.
13. «أعطِ المريض» issues a paper of A-08: frozen words with their version, the day, the dentist. One press prints it and shows it in the patient's app (OD-353); either can be unticked, and it can be taken back. The owner can turn the kind off for the app.
14. In reception's «أوراق اليوم» it is called «تعليمات للمريض», without the treatment. The push says only that something new is in the file.
15. What was given, and when, stands on the timeline and in the tooth's history.

Prescription templates (CLN-17)
16. Shifa's templates (A-08 2) gain a new version with dental ones: pain after an extraction, pain without ibuprofen, a spreading infection, the same with a penicillin allergy, infection around a wisdom tooth, mouth rinse, thrush. They are marked dental and shown first to dentists; other doctors do not see them.
17. A template may carry a short warning to the doctor, shown before its lines are taken: when not to use it. Those with an antibiotic say that in an adult with normal immunity toothache from the nerve alone, and an abscess that is treated the same day without fever or spreading, are not treated with one; and, for a penicillin allergy, that the substitute depends on whether the reaction was severe. Those with ibuprofen name blood thinners, kidney disease and pregnancy. It is text, not a check; every check of A-08 runs on the lines as always.
18. For adults only. Children's doses go by weight, which A-08 leaves out; a child's visit says so in place of the list.
19. They stay hidden until a pharmacist or doctor has reviewed the version, and never live without the drug list (A-08 58). A dentist saves their own templates and bundles as today.

Added by the drawings (owner, 2026-12-31)
20. «تراجع عن «تم اليوم»» is a button of its own; a note opened by mistake is closed with a reason.
21. Shifa's texts after a work have a part «لا ينتظر العيادة»: breathing or swallowing, bleeding while nobody answers, swelling that reaches the eye or the neck. A clinic's own text has only its phone, and the editor says so.
22. «تعليمات للمريض» stands on the message after «تم اليوم», in the session of a canal, after «اكتمل» and at signing.
23. A template that holds a drug of a recorded allergy says so before it is taken.

## Edge cases
- Four teeth in one operation, one of them could not be taken out: its extraction stays planned, and the note says so.
- An extraction for a child: the handout for children is offered, to the parent in the app.
- An implant placed at once in the same place: the extraction's note stands, B-06 has its own.
- A clinic's own handout is changed later: what was given keeps its words.
- The wrong patient got it: cancelled with that reason, it leaves the app by itself (A-11b 70).
- An app too old for the kind does not list it and shows the rest of the file.
- Two charts merge: notes and papers move with their visits.

## Offline
The surgery note is kept on the device as tooth records are; when the extraction it hangs on is refused, it is kept and shown as B-03b's sessions are. A handout is issued with the network; without it the page says so, and it stays offered.

## Permissions
No new key. Surgery note: the visit's dentist; `dental.chart.assist` may fill it, not begin it. Handout: `clinical.notes.write` to give, `clinical.documents.print` to print again, `clinical.release` for the app. Texts of the clinic: owner (`clinical.setup.manage`) or a dentist. Reception prints a given one, and sees no note. Support reads, marked and audited.

## Abuse and privacy
Tables: `tenant_id`, FORCE RLS, isolation case, export with the papers. Clinic texts are plain text, escaped; a link in them is refused. No tooth, treatment, complication or handout name in logs, URLs, signals, pushes, file names or audit rows. Synthetic data only.

## Where it crosses other parts
| Crosses | Rule | Proof |
|---|---|---|
| Chart (B-01) | extraction and root piece are records of the chart; the note points to them | the piece recorded, seen on an old day, taken out months later and that undone, under a planned implant, in the copy; undo of the first extraction |
| Plan and charge (B-02) | one write to done, whether pressed in the note, on the chart or in the plan; filling in or signing a note charges nothing | done from the note, then pressed again in the plan: one line; three teeth: three lines, or the plan's; a drained abscess of a plan: done, charged once, taken back |
| Consent (B-02c) | asked when the note opens, not again at «تم اليوم» of the same visit | signed for 38 and not for 48 in one operation: asked for 48 alone |
| Papers and app (A-08, A-11b) | a handout is one more kind on every route of papers | reception's list, «أوراق اليوم», timeline, export, an old app, the owner's switch |

## Verification contract
| Criteria | Proof |
|---|---|
| 1–5, 7–9, edge cases | API tests, one tooth of four not taken out and a merge among them; browser journey from plan to done; a test that every tooth named is one of the chart's |
| Offline | Browser test with the network cut; the extraction refused, the note kept |
| 6 | Table-driven tests in the chart package, and the sentences of the explanation |
| 10–12 | API tests: hidden, reviewed, clinic's own first, changed treatment |
| 13–15 | API tests of print, app, untick, take back, the kind switched off; print goldens; a test that reception's row names no treatment |
| 16–19 | List tests: every line names a drug of the list, every antibiotic has its warning; API test that other specialties do not get them |
| Permissions | Route matrix; isolation cases |
| Screens | Drawings and contract approved; built screens compared with them |
| Clinical words | A dentist reviews the handouts; a pharmacist or doctor the templates (OD-10, OD-17) |

## Screens
Clinic web (10-inch tablet first, laptop):
- **Before the operation**: the teeth confirmed, risks, consent. **The note**: one tooth, several, another surgery, complications, a piece left, waiting to send, signed.
- **«تعليمات للمريض»**: offered, preview, given, no text, no account, taken back. **Texts of the clinic**: list, editor.
- **Prescription**: dental templates, a warning, a child. **Admin web**: handouts and templates with their reviews.

Patient app (phone, small phone, large text, dark): **the handout** in «ملفي»: open, call the clinic, taken back, offline, error.

## Out of scope
Sending by WhatsApp; handouts in Turkish or English; drug interactions, dose limits, children's doses; implants (B-06); bone grafts (B-06); reminders to take the stitches out; a laboratory's answer to a biopsy, which is attached as a file.

## Decisions taken by Claude
One note for an operation, not one for each tooth. One review for a handout, as it carries no signature: B-02c's lawyer is not needed. Eight texts and seven templates to begin with.

## Sources
Fields: [RN-12 §Q6] (domain knowledge, not verified there). Aftercare: [Kent Community Health NHS](https://www.kentcht.nhs.uk/leaflet/tooth-extraction-after-care/). Medicines: [RN-07 §7]; when an antibiotic is not for a toothache, and what stands in for penicillin: [ADA guideline 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC8270006). Read 2026-12-30. No Syrian leaflet or prescribing guide was found. That the chart refuses a root piece at an extracted tooth was tried on `packages/dental-chart` at `37ede34d`.

## Open questions
None for the owner: OD-353 is answered, as recommended ([closed decisions](../../decisions/closed-a-09-on.md)).
