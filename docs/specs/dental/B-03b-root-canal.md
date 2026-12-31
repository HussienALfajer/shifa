# Spec B-03b: root canal treatment

Status: Approved (owner, 2026-12-30) · Date: 2026-12-30 · Risk tier: T0 (clinical records, RLS, its end charges the patient, patient data waiting on a device) · Owner: product owner
Second third of part B-03 of the [phase map](B-00-phase-map.md), after [B-03a](B-03a-safety-and-examination.md). Builds on [B-01a](B-01a-dental-chart-recording.md) and [B-01b](B-01b-dental-chart-reading.md) (chart, note, copy for the patient), [B-02a](B-02a-treatments-and-plans.md), [B-02b](B-02b-charging-and-installments.md) and [B-02c](B-02c-consents.md). Decisions: OD-17, OD-331, OD-336, OD-341.

## Goal
A root canal takes two or three visits. At each one the dentist sees which canals were found, how long each is and what is left; everybody sees that the tooth is not finished; and it is charged once.

Requirements: DEN-44, DEN-45, DEN-24, DEN-25.

## User stories
- Dentist (طبيب الأسنان) → tooth 46 → «اختبارات العصب» → cold: pain that stays; percussion: painful → picks the diagnosis.
- Dentist → «ابدأ سحب العصب» → four canals with their lengths → medicament and a temporary filling → the mouth shows «بدأ ولم يكتمل».
- Another dentist, two weeks later → opens the tooth → sees the lengths and whose they are → fills the canals → «اكتمل» → the plan's price goes on the invoice.
- Receptionist (الاستقبال) → sees «معالجة لبّية · 46 · بدأت» → books the next session.

## Acceptance criteria
Tests (DEN-45)
1. For a tooth and for others beside it to compare with: cold, heat, electric (its number), percussion, palpation, biting. Each is «طبيعي», «لا استجابة», «ألم يزول», «ألم يستمر», «مؤلم» as the test allows, or not done, which is not «لا استجابة». A sinus tract is a finding of its own.
2. Tests need no treatment to be recorded, and stay in the tooth's history by day. They suggest no diagnosis.
3. The diagnosis is B-01a's (17): one of the pulp and one of the apex. The list gains «لب سليم» and «نسج ذروية سليمة» in a new version, since a full diagnosis names both.

The treatment
4. «ابدأ سحب العصب» opens a treatment on the chart's planned `root_canal` record of that tooth; without one it plans it in the same act. One treatment is open for a record at a time. The page of B-03a (8) comes first, with the consent.
5. **Its state is read from the chart, never typed.** Only stopping, going on again and «بدأ خطأً» are a dentist's own word. The first row that fits counts:

| On the chart | The treatment | «بدأ ولم يكتمل» on the tooth |
|---|---|---|
| begun by mistake: the dentist says so with a reason, while it has no session or all of them are marked wrong | none; readable in the history | no |
| the tooth is out | over, unfinished if it was not done | no |
| a canal treatment of that tooth was finished later, here or elsewhere | over | no |
| stopped by a dentist (16) | stopped; «تابع العلاج» goes on with it | yes |
| planned | open | yes |
| done, by its own record or another that carried the plan out | finished | no |
| done, then taken back in the same visit | open | yes |
| done and signed, then marked wrong in a later visit | unfinished; «تابع العلاج» goes on with it on a new planned record tied to the same treatment of the plan and to the line it was charged by; its canals and consent are kept | yes |
| done, later replaced by a canal treated again | stays finished, in the history | no |
| its plan ended because an extraction is planned | «ينتظر القلع»; open again if that is taken back | yes |
| its planned record taken off or marked wrong | unfinished | yes |

6. **An opened tooth is never shown as untouched.** The mark of the table stands on the mouth, in the tooth's history, on a day chosen in the past, in print, and in the patient's copy the next time the dentist sends it, where a canal begun or finished counts as «تغيّر الفم بعد الإرسال». It is drawn from the treatment, not a second record.

Canals (DEN-44)
7. A canal has a name offered by the kind of tooth (MB, MB2, DB, P, ML, DL, D, B, L, single) or typed; one found later is added, one that was no canal is taken off with a reason. Its state: found, not found or blocked, prepared, medicated, filled.
8. For each: the reference point; the lengths estimated, by apex locator, by x-ray, and the working length, in mm with one decimal; the last file (ISO size) and taper; file system; medicament; filling technique and sealer. For the session: anaesthesia, rubber dam, irrigants, temporary filling, what is left for next time. Only the name is needed.
9. The working length is the dentist's own choice, never computed. A length outside 8 to 35 mm is asked about, with the decimal slip of A-07 45. A canal filled without a working length is pointed out, not refused.
10. **A session is what one visit wrote.** The table shows the newest value of each field with the day and the dentist who gave it; the older ones stay under it. Any dentist of the clinic may go on in their own visit.
11. X-rays of the tooth (B-01b 4) can be marked: before, length, cone, after. The same file, no copy.

Finishing, stopping
12. «اكتمل» is «تم اليوم» of the record: the same command and route as on the chart and in the plan, with its charge (B-02b 1, 2, 5, 6). There is no second way to mark it done. Pressed on the chart or in the plan while canals are not filled, it names them and asks once; going on is possible.
13. A canal treated without this page is still marked done as today, and then the page of B-03a (8) and the consent are asked at «تم اليوم». «سجّل القنوات» is offered, not demanded.
14. **Consent** is asked when the treatment begins, not when it ends weeks later. The 6 months of B-02c (11) count to the first session, so a signature valid then does not grow old while the treatment goes on; nor is «متابعة دون موافقة» asked again. What changes meanwhile is asked once, at the next session: a refusal, a withdrawal, a cancelled consent, a patient who turned 18 after a guardian signed; going on then holds until the end.
15. **Money** (OD-352): begun, it charges nothing; finished, it charges once. Beginning is told to whoever sees the plan at reception as «بدأت», without canals or sessions, so that a payment on account can be taken (A-06). One begun outside a plan is not seen there; the page offers to put it in a plan in one press. Under an agreement it is charged already, and finishing charges nothing. Finished, marked wrong in a later visit, continued and finished again, it keeps its one line.
16. «إيقاف» by the dentist asks for a reason and what the tooth is left with. It charges nothing by itself; the dentist may add a service for what was done (A-07 17). Stopping a plan that holds a begun treatment says «بدأت» before it is confirmed, for what was paid for it would otherwise be given back whole (B-02b 17); its sessions only to who reads the notes. The patient's right to change an answer in the app stays (B-02a 19): a "no" to a begun treatment comes first in reception's list, marked «بدأت», and the tooth keeps its mark. This is one exception to B-02a 10: the record of a begun treatment stays with its plan until it is finished, stopped or the tooth is out, so no second plan prices it. Finished after a "no", it is charged at the plan's price and marked «أُنجز دون قبول مسجّل» (B-02b 5).
17. A treatment without a session for 30 days shows as «لم يكتمل منذ …» in the visit and on the patient's file, and, in a plan, at reception as begun and not booked. Nobody is called by itself (B-08).

Kept, signed, corrected
18. Signing locks a session. A wrong value is corrected in a later visit by a new one marked «تصحيح» with a reason; the old one stays readable. A visit with only a session or a test is not empty anywhere.
19. The note gets the session as lines on a press (B-01b 5, 16, 17), canal by canal.

Added by the drawings (owner, 2026-12-31)
20. One press sets the state of every canal that was found; medicament, technique and sealer are said once for the canals of a state. A canal not found is never counted as filled.
21. «تراجع عن «اكتمل»» is a button of its own, until signing; undoing a word never takes back the end or its charge.
22. A session written on the wrong tooth is marked wrong with a reason; when none is left, «بدأ خطأً» is allowed.

## Edge cases
- A canal treatment again on a treated tooth is a new treatment; the old one stays in the history.
- Two devices write on one canal: the later is refused with both values (B-01a 20); on different canals both are kept.
- Two charts merge: both treatments come along with their visits; two open ones on one tooth are shown, and a dentist stops one.
- A session in a visit whose appointment was cancelled stays, marked with it.
- `pack.dental` is lost: readable; nothing new.

## Offline
With the visit open, sessions and tests are kept on the device and sent in order with the tooth commands, encrypted (ADR-0057). «اكتمل» made offline charges when it arrives (B-02b 11). When a command they hang on is refused (a colleague wrote on the tooth meanwhile), the sessions and tests are kept and shown as «لم تُربط بعد» for the dentist to attach, in a later draft visit when this one was signed (B-03a, Offline), or to drop; they never hold up what waits behind them.

## Permissions
No new key. Write: the visit's dentist (`clinical.notes.write`), or `dental.chart.assist` in the dentist's draft for tests and canals; beginning, finishing, stopping and correcting are the dentist's. Read: `clinical.notes.view`, «مرضاي فقط»; other specialties read only. Reception gets one word, «بدأت», with `dental.plans.view`. Support reads, marked and audited.

## Abuse and privacy
Tables: `tenant_id`, FORCE RLS, isolation case, export; append-only, refused by the database for a signed visit. Audit rows for begun, session, stopped, finished with canals left: ids only. No tooth, canal or value in logs, URLs, signals. Synthetic data only.

## Where it crosses other parts
| Crosses | Rule | Proof |
|---|---|---|
| Chart (B-01) | the record is the chart's; the treatment hangs on it and keeps no status of its own | every row of the table of criterion 5, on the real chart package, and a merge |
| Plan (B-02a) | a begun treatment stays held by its plan; declining or stopping it says that it was begun; its appointment ends without it done, so it can be booked again | API tests of answer, stop, booking, and the patient's own "no" in the app, then finished all the same (B-02b 5) |
| Charging (B-02b) | one charge, from «تم اليوم» alone | three visits, two dentists, the command twice, offline: one line; undone and done again: one line; signed, marked wrong, continued, finished: one line |
| Consent (B-02c) | asked at the beginning, not again at the end | signed 7 months before the end; refused, withdrawn, or turned 18 between two sessions; done with nothing begun |
| Patient's copy (B-01b 13) | says «بدأ ولم يكتمل», no canal | the copy's test of excluded fields gains canals and tests; `changesSince` names a canal begun, stopped and finished |

## Verification contract
| Criteria | Proof |
|---|---|
| 1–3 | API and contract tests; not done is never shown as no response; list version test |
| 4–6 | Table-driven tests: begun on the wrong tooth, finished elsewhere after a stop, each row of criterion 5 made by real chart commands; drawing on today and on an old day |
| 7–11 | API tests: canal added and taken off, newest value with its author, limits, two writers |
| 12–14 | API tests of each path to done, canals left, consent at the beginning |
| 15–17 | API tests with a plan, without, under an agreement, stopped; reception's answer holds one word more and nothing else |
| 18, 19, edge cases | Database guard; correction; note text kept; two open ones after a merge; a cancelled appointment; `pack.dental` lost |
| Offline | Browser test with the network cut; API test: the plan refused, its sessions kept and attached, the queue goes on |
| Permissions | Route matrix; isolation cases |
| Screens | Drawings and contract approved; built screens compared; journey: begin, second session, finish, pay |
| Clinical words | A real dentist treats an invented case on it before any clinic uses it (OD-17) |

## Screens (clinic web; 10-inch tablet first, laptop)
- **Tooth tests**: empty, with teeth to compare, earlier days.
- **The treatment**: beginning, first session, second session with earlier values, canal added, value corrected, two writers, waiting to send, finished, stopped, over, signed, another specialty.
- **Finishing**: all filled, canals left, with the charge. **Stopping**: reason; the plan's stop page with a begun treatment.
- **The mouth, the plan and reception** with «بدأ».

## Out of scope
Apical surgery as a treatment of its own (B-03c's note holds it); healing scores and the call for a check-up (B-08); charging by sessions; reading lengths from a device; x-ray measurement (phase D); pulpotomy, which stays a chart item.

## Decisions taken by Claude
The state is computed, as the plans' is. Consent at the first session. 30 days in criterion 17. No diagnosis from tests: the terms are the American association's list of 2009; its draft revision with the European society is not adopted, and its text may not be copied, so ours stays our own wording and gets a new version when they settle.

## Sources
[RN-12 §Q4]. Terms and their revision, read 2026-12-30: [AAE draft table](https://www.aae.org/specialty/wp-content/uploads/sites/2/2025/07/PeriapicalTable_ForWeb07172025.pdf), [status](https://ryansmithdds.com/resources/reference/aae-recommended-diagnostic-terminology) (a dentist's page, not the association's). The fields beyond DEN-44 and the limits of criterion 9 are common practice as Claude knows it, not sourced: for the reviewing dentist.

## Open questions
None for the owner: OD-352 is answered, as recommended ([closed decisions](../../decisions/closed-a-09-on.md)).
