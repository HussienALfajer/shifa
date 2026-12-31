# Spec B-03a: safety questions before treatment, and the examination

Status: Approved (owner, 2026-12-30) · Date: 2026-12-30 · Risk tier: T0 (clinical records, RLS, patient data waiting on a device) · Owner: product owner
First third of part B-03 of the [phase map](B-00-phase-map.md), cut in three by Claude: this spec asks and examines; [B-03b](B-03b-root-canal.md) treats canals; [B-03c](B-03c-surgery-and-handouts.md) holds surgery, handouts and prescription templates. Builds on [A-07](../clinical/A-07-visit-and-clinical-record.md) (history, alerts, templates), [B-01a](B-01a-dental-chart-recording.md) and [B-02c](B-02c-consents.md). Decisions: ADR-0009, ADR-0057, OD-17, OD-331, OD-341.

## Goal
Before a tooth is taken out or a canal is opened, the clinic has asked what could harm this patient, and the answer stands in front of whoever treats them. A full examination takes a few minutes and says what was looked at, not only what was found.

Requirements: DEN-23, DEN-26, DEN-53, CLN-02, CLN-28, CLN-29, CLN-37.

## User stories
- Assistant (المساعد) → «أسئلة السلامة» → "do you take a blood thinner?" → yes, warfarin → the chip «مضاد تخثر: وارفارين» stands in every clinical header.
- Dentist (طبيب الأسنان) → starts an extraction → «لم تُسأل أسئلة السلامة» → asks now, or goes on, and the record keeps it.
- Patient (المريض), six months later → «هل تغيّر شيء؟» → no → one press.
- Dentist → «فحص كامل» → «الباقي سليم» → an ulcer on the tongue with a photo and a day to look again.

## Acceptance criteria
«أسئلة السلامة» (DEN-26)
1. About 20 questions, each answered yes, no or «لا يعرف»; a question not asked is shown as not asked, never as no. A yes asks what matters for it (below). It is said who answered: the patient, or a guardian by name and relation.
2. The questions are a versioned platform list with a clinical review (A-08 2, 57), hidden until a dentist has reviewed them. An answer keeps the version it was asked in.
3. **One home for a fact.** The history of A-07 stays its owner. A yes makes or confirms the history item in the same act; the questionnaire keeps the answer and points to the item. A history item gains a **risk**, one of the keys below. A medicine may be **past but still counting** (a bone injection of 2021): it keeps its chip and is said as past wherever medicines are read, never as a current one: the file's card, «من الملف», the prescription, a referral letter.

| Asked about | A yes says also | In the file | Risk |
|---|---|---|---|
| Blood thinner | which; for warfarin the last INR and its day | medicine | `anticoagulant` (exists) |
| Aspirin, clopidogrel | which | medicine | `antiplatelet` |
| Bone medicine or injection, now or ever | which, since, last dose, for bones or for cancer | medicine | `bone_drug` |
| Cortisone for months; other medicines | which | medicine | |
| Allergy: penicillin, other antibiotic, local anaesthetic, painkillers, latex, other | what happened | allergy | (exists) |
| Artificial or repaired heart valve, past heart infection, heart disease from birth | which | chronic | `endocarditis` |
| Heart attack, stent, pacemaker; blood pressure; diabetes; liver; kidney; asthma; epilepsy | since; for diabetes whether controlled | chronic | |
| Bleeding that did not stop, or a bleeding disorder | when | chronic | `bleeding` |
| Weak immunity | only whether from an illness or a treatment; the illness is not asked | chronic | `immunity` |
| Radiation to the head or neck | year | chronic | `jaw_radiation` |
| Pregnant, breastfeeding (female patients), asked anew in every visit with an operation | the expected date | pregnancy; flagged note | (exists) |
| Trouble with anaesthesia or treatment before; smoking; anything else | words | flagged note; social note | |

4. **Hepatitis and HIV are not asked by name** (OD-350): the list asks about liver disease and weak immunity, which change the treatment, and says that every instrument is sterilised for everybody. The chip says «مناعة ضعيفة» and no illness.
5. Each risk is a chip in every clinical header and on the prescription, warning level; red stays for a severe allergy alone (A-07 33). All doctors who read the file see it.
6. An answer that disagrees with the file («الملف يقول: وارفارين») shows both. Nothing of the file is ended by a no: a doctor ends the item with a reason, or the answer is corrected. What the patient wrote in the app stands beside its question as «ذكره المريض»: the assistant's answer is kept, and the item keeps that mark until a doctor confirms it (A-07 49), all of them in one press.
7. Asked by the assistant or the dentist at the clinic (OD-348). «لا تغيير» confirms all answers of the last time in one press, after showing every yes. Answers are kept by day and never overwritten; after 12 months all are asked again. When every allergy question is answered no and the file holds none, this is A-07's «لا حساسية معروفة»; with one in the file it is a disagreement (6).

Before an extraction, surgery or a canal (OD-349)
8. When surgery or a canal is begun, an extraction or an implant is marked «تم اليوم», or a canal is marked so without having been begun (B-03b 13), the screen shows on one page: when the questions were answered, **what the file holds now** (every active illness, allergy, medicine, pregnancy and flagged note, those with a risk first), the consent (B-02c). Answers that were not given or confirmed in this visit are followed there by «هل تغيّر شيء؟», with «لا تغيير» in one press. Pregnancy is never part of that press: it has its own answer there. A later session of a canal shows the same line above the canals, without a window. Never asked, asked in part or older than 12 months, it asks once: «اسأل الآن» or «متابعة دون أسئلة السلامة». Going on is always possible and is kept with who and when. It is one question together with the consent's and the charge's, never three windows.
9. Beside each risk stands one or two sentences on what to check, and with whom, from the reviewed list (OD-351). They never give a dose, never say to stop a medicine, and name their source to the dentist.
10. For a patient on warfarin the page of an extraction, a surgery or an implant says one of these of the INR: none recorded, or older than 72 hours: measure it before starting; 24 to 72 hours old: enough only for a stable patient; 4 or above: delay, or refer when it is urgent, and tell who treats them. A new value is written there: a dated reading of the visit, beside the medicine in the file. It stops nothing.
11. Nothing is judged from what was not asked. «لا مخاطر معروفة» is said only when every question was answered no, confirmed in this visit, **and** the file holds none of what 8 lists, whoever wrote it and with or without a risk key, what the patient said in the app included. A medicine prescribed at the clinic since the last answers is listed too, also when the doctor did not add it to the file (A-08 12).

The examination (DEN-23)
12. One press opens «فحص كامل» in the visit: face and neck, soft tissues (lips, cheeks, tongue, floor of the mouth, palate, gums, throat), bite, jaw joint, tooth wear. Each place is «سليم», a finding, or «لم يُفحص», which is how it starts. «الباقي سليم» answers the rest of one section, and names what it will answer.
13. A finding has words (≤ 300), its place, a size in mm where it has one, and photos of the visit. It may be marked «تحتاج مراجعة» with a day; it then stands on the chart until an examination answers it.
14. The bite: molar relation on each side, overbite, overjet in mm, crossbite, open bite, signs of grinding. B-07 reads these and keeps no copy.
15. The last examination is shown beside the new one, never copied into it.

Jaw joint and tooth wear (DEN-53)
16. **Jaw joint:** three questions (pain in the temple or jaw, pain on opening or chewing, locking; each once a week or more), the opening in mm, sounds, deviation and tender muscles by side. The result says «يحتاج تقييمًا للمفصل» or «لا علامات»; it is no diagnosis. An opening under 35 mm is marked in an adult.
17. **Tooth wear (BEWE):** the worst surface of each sextant 0 to 3, or no teeth to score. The sum and its level (0–2, 3–8, 9–13, 14 and more) show only when all six are said, with the note that the limits are their author's estimate. Not offered in a milk dentition.

Kept, signed, corrected
18. An examination and an answered questionnaire belong to a visit and are locked by its signature. A mistake found later is corrected by a new one, or by an addendum; the old one stays readable.
19. A visit with only an examination is not empty anywhere, as one with only teeth (signing, «بانتظار التوقيع», deleting empty drafts, whether an arrived patient was seen). The questions count as vitals do: they are kept, and they alone neither make a visit ready to sign nor say that the doctor saw the patient.
20. «أضف إلى الملاحظة» writes the examination and the risks into the note as lines, by B-01b's rules (5, 16, 17).

Added by the drawings (owner, 2026-12-30)
21. Without a name and a relation of who answers for the patient, the page of 8 says «دون اسم من أجاب»; «لا تغيير» waits for them.
22. The page of 8 names the teeth of an extraction by number, name, side, reason and last x-ray, each planned extraction with a tick, and the button repeats those chosen (B-03c 2).
23. A finding is finished when it is said whether, and when, it is looked at again. The rest of what the drawings settled is in the [contract](B-03-screen-contract.md), "Rules the drawings settled".

## Edge cases
- Two charts merge: both histories join as A-07 46 has it, a risk stays if either had it; where the last answers differ, the questions count as not asked.
- A patient under 18: a guardian answers; one who turned 18 since is asked again.
- A questionnaire half done stays as it is, with how many are left.
- The clinic loses `pack.dental`: answers, chips and examinations stay readable; nothing new is written.
- The list is hidden: the history of A-07 works as today, the page of criterion 8 says that the questions are not available, and asks nothing.

## Offline
An examination is kept on the device like tooth records (B-01a 19). The questions need the network, because they write the history (A-07 50); offline, criterion 8 uses what the device knows, says so, and refuses nothing. **What the server refuses** (the visit was signed on another device) stays on the device and is shown to who wrote it, who takes it into their next draft visit of that patient with its real day and «سُجّل دون اتصال», or drops it. ADR-0057's 30 days hold, and the row says when they end.

## Permissions
No new key. Questions: `clinical.intake.write` with `clinical.notes.view` (doctor, assistant). Examination: the visit's dentist, or `dental.chart.assist` in the dentist's draft (OD-331). Ending a history item: as today. Reading: `clinical.notes.view`, «مرضاي فقط». Reception, accountant: nothing, not even that the questions are missing. Support reads, marked and audited.

## Abuse and privacy
Every table: `tenant_id`, FORCE RLS, isolation case, export. Questions, answers, risks and findings never reach logs, URLs, signals or audit rows. Opening them is audited as opening the visit. The patient's app shows none of this in this part. Synthetic data only.

## Where it crosses other parts
| Crosses | Rule | Proof |
|---|---|---|
| History and alerts (A-07) | one item per fact; the chips come from the history alone | a yes, then the item ended in the history: the chip goes, and the next page of criterion 8 shows the disagreement |
| Prescriptions and letters (A-08) | an allergy from a yes is in the allergy check at once; a past medicine is never printed as current | API tests: penicillin said yes, amoxicillin warns; a referral with a bone injection of 2021; warfarin prescribed after twelve noes shows on the page of criterion 8 |
| «تم اليوم», charge and consent (B-02) | one write, one question; a command sent twice asks and keeps once; without `ask` nothing is refused | API test with all three missing; offline then online |
| Extraction (B-01) | the prototype's warning for a blood thinner becomes this page | journey |

## Verification contract
| Criteria | Proof |
|---|---|
| 1–3, 6, 7 | API tests: each question's yes makes its item, a second yes makes no second item, disagreement, confirmation, app answers |
| 4, 9 | A test that no text of the list names a dose or tells to stop a medicine; the dentist's review |
| 5, 11 | Table-driven tests of chips; of the summary with one question missing, one not confirmed today, and a risk only the file knows, typed without a key, or prescribed and not added |
| 8, 10 | API tests of each word (never, part, old, not confirmed), kept once; INR none, 25 hours, 73 hours, 4.0; pregnancy left unanswered after «لا تغيير»; a canal done and never begun; browser journey; offline |
| 12–15 | API and contract tests; a test that «لم يُفحص» is never counted or printed as healthy |
| 16, 17 | Table-driven tests: any yes; sums at 2, 3, 8, 9, 13, 14; five sextants give no sum |
| 18–20, edge cases | API tests before and after signing; each place that asks whether a visit is empty or the patient was seen; two charts; a patient who turned 18; the hidden list; `pack.dental` lost; an examination refused after it was offline |
| Permissions | Route matrix; isolation cases; reception's answers hold none of it |
| Screens | Drawings and contract approved; each contract row has a contract test; built screens compared with the drawings |
| Clinical words | A dentist reviews the questions, the sentences and the limits before any clinic sees them (OD-17) |

## Screens (clinic web; laptop, 10-inch tablet)
- **«أسئلة السلامة»**: first time, some answered, a yes opened, disagrees with the file, from the app, nothing changed, old, guardian, hidden list, offline, read only, error.
- **Before starting** (criterion 8): all well, risks, never asked, old, with consent and charge, offline.
- **«فحص كامل»**: empty, in work, findings, beside the last one, to be looked at again, signed, waiting to send, no permission. **Jaw joint**, **tooth wear**: not complete, result.
- **On the patient's file**: last examination, open findings, when the questions were answered.
- **Admin web**, in «القوائم السريرية»: the questions with their sentences and review.

## Out of scope
The patient answering on the clinic's tablet or at home; drug interactions; the full jaw-joint protocol (Later); gum screening (B-05); caries risk (B-08); an orthodontic examination (B-07); a call for findings to be looked at again (B-08).

## Decisions taken by Claude
The cut in three. The risk as a field of the history item, not a second list of alerts. 12 months for the answers. The questionnaire and the examination are forms of the template engine, which today holds text alone and learns coded answers: an ADR in the first API slice. Not examined is the start of every place, because the trial of the chart showed what a silent "none" does ([fault 5](../../spikes/s8-automated-trial.md)).

## Sources
Read 2026-12-30. Questions: [RN-07 §6]. INR below 4, ideally within 24 hours, within 72 when stable, and which procedures bleed: [SDCEP, anticoagulants, 2nd ed.](https://sdcep.org.uk/published-guidance/anticoagulants-and-antiplatelets/). Bone medicines, past use counting as present: [SDCEP, MRONJ](https://companion.sdcep.org.uk/prevention-of-medication-related-osteonecrosis-of-the-jaw/assessing-patient-risk/risk-categories). Heart conditions: [AHA 2021](https://pubmed.ncbi.nlm.nih.gov/33853363/). The same precautions for every patient: [CDC](https://www.cdc.gov/dental-infection-control/hcp/summary/standard-precautions.html). BEWE, its limits "based on experience": [Bartlett 2008](https://pmc.ncbi.nlm.nih.gov/articles/PMC2238785). Jaw questions: [3Q/TMD](https://pubmed.ncbi.nlm.nih.gov/27573533/), one yes is positive there; 35 mm and two yeses in the [RCS England summary](https://www.rcseng.ac.uk/-/media/FDS/TMD-Clinician-summary-document.pdf): the reviewing dentist picks. No Syrian source was found; the 12 months are a guess.

## Open questions
None for the owner: OD-348 to OD-351 are answered, each as recommended ([closed decisions](../../decisions/closed-a-09-on.md)).
