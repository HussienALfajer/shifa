# Spec B-01a: dental chart in the visit — recording

Status: Approved (owner, 2026-12-28) · Date: 2026-12-28 · Risk tier: T0 (clinical records, RLS, permission keys, patient data waiting on a device) · Owner: product owner
Part B-01 of the [phase map](B-00-phase-map.md), cut in two by Claude: this spec records; [B-01b](B-01b-dental-chart-reading.md) reads back, prints, explains and sends it to the patient's app. Builds on [A-07](../clinical/A-07-visit-and-clinical-record.md) and [A-02](../platform/A-02-settings-entitlements-console.md). Sources: [dental domain](../../domain/dental.md), [automated trial](../../spikes/s8-automated-trial.md), [slice S8b](../../slices/0.3-s8b-charts-session-mode.md). Decisions: ADR-0009, ADR-0031, ADR-0047, ADR-0057, OD-17, OD-330.

## Goal
In the visit, a dentist records what is in the mouth and what is planned, and marks a plan as done today. The next visit opens on the same mouth, and nothing recorded is ever lost.

Requirements: DEN-01 to DEN-11, DEN-15, DEN-24, DEN-49 (chart items only), DEN-62, CLN-33 to CLN-36.

## User stories
- Dentist (طبيب الأسنان) → tooth 46, its surfaces, «نخر» → one record, one undo.
- Dentist → plans a crown on 16 → three weeks later «تم اليوم» → the crown is in the mouth with that date, and the plan is closed.
- Dentist → plans to extract 38 → chooses the reason «انطمار».
- Assistant (المساعد), with the owner's permission → records what the dentist calls out → their name stands on it until the dentist signs.
- Orthopedic surgeon in the same clinic → opens the patient's file → sees the mouth, cannot change it.

## Acceptance criteria
The chart and the visit
1. One chart per patient, for the whole clinic. It is written only inside a draft visit whose doctor's approved specialty is `dental`, in a clinic holding the new entitlement `pack.dental`. The entitlement is off for every clinic until a real dentist has tried the chart (OD-330).
2. The visit gains «الأسنان» beside the note; the general note stays (CLN-35). The patient's chart shows the mouth, read only.
3. A record is an event: tooth, surfaces or area, item, layer, details, visit, author, time. A change adds an event; none is updated or deleted.
4. While the visit is a draft its own records can be undone or removed, which leaves a trace. Signing locks them (the command is refused with `visit_signed`). A wrong record of a signed visit is ended in a later visit as «سُجّل خطأً» with a reason; the original stays readable.

Teeth
5. FDI numbers: permanent 11–48, primary 51–85, an extra tooth beside a numbered one. The dentition starts from the patient's age (under 6 primary, 6 to 12 mixed, else permanent; unknown age: permanent) and the dentist changes it, by tooth where mixed.
6. When a permanent tooth replaces its milk tooth, the milk tooth's records stay and are reachable from the new one.
7. Surfaces are stored as M, O, D, B, L, V; the screen names them by the tooth's place.

Recording
8. Tooth first, then surfaces, then the item. Several teeth can be chosen for one item. Typing an FDI number chooses the tooth; Arabic-Indic digits are read.
9. Existing and planned are never on one toolbar. The choice returns to «موجود في الفم» with each newly chosen tooth.
10. Items and their details:

| Group | Items |
|---|---|
| Findings | caries (depth), fracture, root remnant, periapical lesion, mobility (1–3), impacted, partly erupted, watch |
| Absent | never formed or not present «غير موجود», extracted «مقلوع» |
| Restorations | filling (material), crown (material), steel crown, veneer, root canal treatment, post and core, implant, bridge, denture |
| Children and prevention | pulpotomy, sealant, fluoride varnish, space maintainer |
| Whole mouth, arch, quadrant or sextant | scaling |

11. Each record is planned, done here (with date), existing from here, existing from elsewhere, or a finding. A planned one may be marked referred. Status differs by pattern and word, not only by colour.
12. «تم اليوم» turns a planned record into the done one, on the visit's date; an earlier date may be typed. It is the same record, not a second one. No charge is made: until B-02 the dentist adds the service as today (A-07 criterion 17).
13. Doing one thing ends what it replaces, and the line says what ended: a filling ends caries on its surfaces, a crown all caries of the tooth, an extraction every plan on it but its replacement. An item that would end records lists them and asks first.
14. An impossible record is refused with its reason in words (a filling on an extracted tooth, a bridge without an abutment). The server refuses the same.
15. A bridge, a denture and a splint are one group, recorded and removed as one; a bridge may stand on implants and may have a cantilever.
16. A planned extraction needs a reason, from a short list or typed (OD-333).
17. A tooth can carry a short note (300 characters) and one or more diagnoses: pulp, apical, caries or gum. The lists stay hidden until the dental advisor has reviewed them (OD-17); free text works meanwhile.
18. A favourites bar per dentist, with number keys. Undo names what it took back.

Weak connection
19. With the visit already open, records are kept on the device and sent on reconnect, encrypted as ADR-0057 says; the screen shows how many wait. Opening a visit and signing need the network.
20. Two people writing on one mouth: records on different teeth are both kept. On the same tooth, the later command is refused with `stale_tooth` and the answer shows both; nothing is overwritten silently.

Speed
21. On the cheapest supported tablet a press on a tooth answers within 200 ms and the chart opens within 3 s. The solid mouth is made lighter to meet this, or a flat drawing takes its place on weak devices with the same records and presses. A device without WebGL gets the flat drawing.

Kept from the drawings (owner, 2026-12-28)
22. A milk tooth has a favourites bar of its own, children's items first.
23. On a phone the patient's name and alerts take one line above the mouth.
24. Splints, sextants and an extra tooth on the drawing wait until a dentist asks for them; an extra tooth can be stored (`beside`).

## Edge cases
- Merge of two charts: the kept patient holds both histories; teeth on which they disagree are listed for a dentist to settle.
- «مرضاي فقط» applies to the mouth as to visits. A dentist who left: their records stay.
- The clinic loses `pack.dental`: the mouth stays readable, nothing new is recorded.
- A cancelled visit with records keeps them, marked with its state.

## Permissions
| Who | Read | Record |
|---|---|---|
| Dentist | `clinical.notes.view` | `clinical.notes.write`, own visit |
| Assistant | `clinical.notes.view` | new key `dental.chart.assist`, off by default, given by the owner per member (OD-331) |
| Doctor of another specialty | `clinical.notes.view`, read only (OD-332) | no |
| Owner, support session | as visits today | no |
| Reception, accountant | no | no |

The assistant cannot sign. The new key changes the permission model, so its pull request waits for the owner's click.

## Privacy and abuse
Every table: `tenant_id`, FORCE RLS, isolation case, a row in the clinic's export. Opening the mouth is audited as opening the visit; each write has an audit row without clinical text. Tooth, item and note never reach logs, URLs or signals. The patient sees none of these records until the dentist sends the mouth (B-01b). Synthetic data only.

## Verification contract
| Criteria | Proof |
|---|---|
| 1, 2, Permissions | Route matrix; API tests with and without the entitlement, the specialty and the key |
| 3, 4 | Database guards refuse update and delete; API tests before and after signing |
| 5–7, 11–16 | Table-driven tests of the pure chart package, used by the screen and the server; the 14 faults of the trial as cases |
| 8–10, 17, 18 | Contract tests; browser journeys of the ten S8 tasks and of «تم اليوم» |
| 19, 20 | Browser tests with the network cut; API test of two writers |
| 22, 23 | Browser journey on a child and on a phone, compared with the drawings |
| 21 | Measured on a real cheap tablet, the numbers in the slice file; CPU-limited browser check in CI |
| Screens | Drawings and screen contract approved; each contract row has a contract test; built screens compared with the drawings |
| Clinical words | A real dentist's trial before `pack.dental` is given to any clinic; the advisor's review (OD-17) |

## Screens (clinic web; laptop, 10-inch tablet; phone to read and for one tooth)
- **Mouth in the visit:** empty, child, mixed, with records, tooth chosen, several chosen, planned, waiting to send, conflict, signed, refused record, loading, error, no permission.
- **Tooth card:** surfaces, items, details, note, diagnosis, what is recorded with «تم اليوم».
- **Dialogs:** what will end; reason of an extraction; bridge and denture; ending a wrong record.
- **Mouth on the patient's chart:** read only, empty, no permission.
- **Team:** the assistant's switch. **Admin web:** the entitlement; the dental lists in «القوائم السريرية».

## Out of scope
History, filters, date slider, print, photos, note text, explanation and the patient's app (B-01b); prices, charges and plans as documents (B-02); canals and nerve tests (B-03); gum examination (B-05); voice (Later).

## Decisions taken by Claude
The cut in two; events per tooth; the age limits of criterion 5; the entitlement as the lock before a dentist's trial; «غير موجود» in place of «مفقود», which all six testers doubted; the layer going back to existing. The rules of criterion 13 stand as in the prototype until a dentist confirms them.

First measurement of the prototype (2026-12-28, Chromium, no graphics card): 27 MB of geometry; one press on a tooth draws 2.8 million triangles in 205 calls, shadow and enlarged tooth included. Building the mouth blocks the page for about 2 s, and up to 5.5 s with the processor slowed six times. Too heavy to take over as it is; the graphics speed of a real tablet is not measured.

## Open questions
None. The owner answered on 2026-12-28: OD-331 to OD-334.
