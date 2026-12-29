# Spec B-01b: dental chart in the visit — history, print, explanation and the patient's app

Status: Approved (owner, 2026-12-28) · Date: 2026-12-28 · Risk tier: T0 (clinical content leaves the clinic for the patient's app; the rest T1) · Owner: product owner
Second half of part B-01 of the [phase map](B-00-phase-map.md); built after [B-01a](B-01a-dental-chart-recording.md), whose records, permissions and privacy rules it uses. Builds on [A-07](../clinical/A-07-visit-and-clinical-record.md) (attachments, note) and [A-08](../clinical/A-08-prescriptions-reports-printing.md) (issued documents), and [A-11b](../patient-app/A-11b-patient-app.md) (what a clinic releases to the app). Decision: OD-334.

## Goal
The dentist sees what happened to a tooth and when, the visit note writes itself from what was recorded, and the patient understands their mouth on the screen, on paper and in their app.

Requirements: DEN-12, DEN-13, DEN-14, DEN-25, DEN-57, PAT-25.

## User stories
- Dentist → tooth 36 → its history: caries in March, filled in April, by whom, with the x-ray of that day.
- Dentist → finishes recording → «أضف إلى الملاحظة» → edits the text and signs.
- Dentist → «شرح للمريض» → shows the tooth to extract, why, and what comes in its place.
- Patient (المريض) → leaves with a printed mouth and its legend.
- Dentist → signs → «أرسل المخطط إلى تطبيق المريض» → the patient opens «ملفي» at home and sees their mouth and what is planned.
- Mother (الأم) → sees her son's mouth under his name in the family.

## Acceptance criteria
1. Filters: all, existing, planned, done here. Existing crowns and bridges stay visible under «الخطة».
2. «المخطط في تاريخ»: the mouth as it was on a chosen day, rebuilt from the events and marked as old; it is read only.
3. The history of a tooth lists every event with date, author, status, note and photos, those of its milk tooth and those ended as wrong included.
4. A photo or x-ray of A-07 can be tagged with one or more teeth, at upload or later; it then shows in the history of each. One file, never a copy.
5. The visit's records become Arabic note text, one line per tooth, only on a press. The dentist edits it; a second press adds what is new and never overwrites typed text. The signed note keeps its text whatever the chart does later.
6. The mouth prints on A4 through the issued documents of A-08, with name, date, legend and a written list, readable in black and white. The issued copy is kept and never changes.
7. The explanation tells only recorded facts, in plain Arabic without surface letters. It opens on the chosen tooth, or on up to six teeth with what matters most first, and ends with a summary. The dentist chooses what is left out.
8. Every planned extraction is shown with its reason; caries without a plan says «يُناقش مع الطبيب»; a planned implant, bridge or crown is visible in the picture after treatment. A child's mouth speaks of «ابنك» or «ابنتك» to the parent when the sex is recorded.
9. The explanation shows no price, no other patient and none of the clinic's own notes. It can fill the screen, and leaving it returns to the same place.
10. Nothing here writes to the mouth.

The patient's app (OD-334)
11. After signing, the visit's dentist sends the mouth with one press, after a preview of what the patient will see. Nothing goes by itself. It is a new subject of A-11b's release: same key `clinical.release`, states, versions, withdrawal and audit.
12. What is sent is a copy of that day with its date and dentist. Later records do not change it; the visit says «تغيّر الفم بعد الإرسال» and offers to send again, which replaces the copy and keeps the earlier version.
13. It holds the teeth, what is in them and what is planned, with the sentences of criterion 7 and the reason of a planned extraction. Never: the dentist's notes, diagnoses, records ended as wrong, authors other than the dentist, prices.
14. The app shows a still picture of the solid mouth, which does not turn, with a plain list under it (OD-335), in «ملفي» of the person it belongs to. A press on a tooth tells what it has and what is planned. The drawing never stands alone: a screen reader and large text get everything from the list.
15. The push says only that something new is in the file, without clinical words. A patient without an account gets it when one is linked, as summaries do.

Kept from the drawings (owner, 2026-12-28)
16. Signing says which tooth records are not in the note, and adds them with one press; the dentist may sign without them.
17. A line of the note whose record was changed or taken off is pointed at, never rewritten.
18. Before sending again the dentist sees what changed since the copy the patient has.
19. The tooth's number stands beside its name in the app, so that it matches the paper.

## Edge cases
- No records: the explanation says so and offers nothing to turn through. A date before the first record: an empty mouth with that sentence.
- The mouth was sent and a record in it is later ended as wrong: the dentist is asked to send again or withdraw.
- The app offline shows what A-11b keeps for released items; an app too old for the mouth does not list it, and keeps showing the rest of the file; later versions say to update for a kind they do not know.
- A hidden attachment (A-07 criterion 25) leaves the tooth's history too.
- A visit recorded offline prints only after it was sent. Print follows `clinical.documents.print`.
- A weak device gets the flat drawing of B-01a criterion 21 in the explanation as well.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–3 | Table-driven tests that rebuild a mouth from events on given days; contract tests |
| 4 | API tests: many teeth on one file, permission, hidden file; isolation case |
| 5 | Unit tests of the text per item; API test that typed text is kept |
| 6 | Print snapshot in colour and in grey; the issued copy stays the same after a later record |
| 7–9 | Table-driven tests of the sentences; browser journey; the owner reads the sentences with the drawings |
| 10 | No write route to the mouth; route matrix |
| 11–13, 15 | API tests of send, send again, withdraw, unsigned visit, another dentist, no account; a test that a sent copy holds none of the excluded fields; isolation cases for both clinic and account |
| 14 | Widget tests and screenshots of the app, large text and screen reader; journey from sending to reading on an emulator (runs locally) |
| 16–18 | Browser journeys; API test that the note's text is never changed by the system |
| 19 | Widget test |
| Screens | Drawings and screen contract approved; built screens compared with them |
| Clinical words | A real dentist reads the sentences and the note text before any clinic uses them; the advisor's review (OD-17) |

## Screens
Clinic web (laptop, 10-inch tablet; history on a phone):
- **Filters and date** on the mouth: today, an old day, before the first record.
- **Tooth history:** empty, long, with photos, with an ended record, milk tooth before it.
- **Tagging** a photo with teeth: at upload, later.
- **Note text:** preview, added, something new to add.
- **Print:** preview, issued copy.
- **Explanation:** one tooth, whole mouth, before and after, child, summary, nothing recorded, full screen.
- **Sending**, in «ما يراه المريض»: preview, sent, opened, changed since, no account, withdrawn, not signed.

Patient app (phone, small phone, large text, dark):
- **«مخطط أسناني»** in «ملفي»: adult, child, one tooth pressed, nothing planned, newer copy came, withdrawn, loading, offline, error.

## Out of scope
The history of a tooth and x-ray tags in the app; sending by WhatsApp, the x-ray viewer and mounts (phase D), the gum report (B-05), prices (B-02), a list of the plan with prices (B-02).

## Decisions taken by Claude
Note text comes on a press, not by itself; six teeth at most in one explanation; the printed mouth is an issued document of A-08, not a picture among the attachments as DEN-14 words it; the app gets a still picture of the solid mouth, not the turning one, because cheap phones are common there (assumed; the owner chose the still picture over a flat drawing, OD-335); the dentist sends after signing, as visit summaries already work.

## Open questions
None.
