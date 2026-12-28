# B-01 screen-to-API contract

Status: Final (drawings approved by the owner, 2026-12-28) · Date: 2026-12-28 · Owner: product owner
Companion of [B-01a](B-01a-dental-chart-recording.md) and [B-01b](B-01b-dental-chart-reading.md). Drawn in [B-01-01](../../slices/B-01-01-design-and-screen-contract.md). A row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-07's contract](../clinical/A-07-screen-contract.md) hold: one row per screen and state, keys not Arabic text, server time, `commandId` on every write, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 5xx), which are not repeated. What B-01 adds:
- "a n" is a criterion of B-01a, "b n" of B-01b. **Owner** is the API slice that delivers and tests the row. A row without a route is client behaviour and names its UI slice.
- **The rules live in one pure package** (`packages/dental-chart`): what an item ends, what is refused, the mouth on a day, the sentences and the note text. The screen and the server call the same functions; the server's answer wins.
- **Entitlement off** (`pack.dental`): reads work, every write answers 403 `feature_unavailable` (a: "The clinic loses `pack.dental`").
- **No tooth, item or note** in a URL, a log, a signal or an audit row. Tooth numbers travel in bodies; that is why reads of one tooth are filtered in the client from the whole mouth.

### Shared shapes
- **`ToothRecord`** (a record with its events): `id` (a UUID made by the client, so that a later command made offline can name it), `version`, `events[]` (`id`, `order` in the whole mouth, `commandId`, `command`, `kind` `added`/`changed`/`marked_done`/`ended`/`undone`, `day` it counts from, `at`, `byName`, `visitId`, the `values` it set, for an ending its `end`, for `undone` the event it `undoes`: the history, `mouthOn` and a stale note line read these), then its present state: `tooth` (FDI) or `area` (`mouth`, `upper`, `lower`, `q1`–`q4`), `beside` (true: an extra tooth beside it), `item`, `status` (`finding`, `planned`, `done_here`, `existing` (a treatment found in the mouth, not asked who made it), `here_before`, `elsewhere`), `surfaces[]` (`M`, `O`, `D`, `B`, `L`, `V`), `detail` (key) or `detailText`, `reason` (key) or `reasonText` (a planned extraction), `referred`, `groupId` and `role` (`abutment`, `pontic`, `cantilever`) for a bridge, `since`, `recordedAt`, `recordedByName`, `visitId`, `visitState`, `visitCancelled` (a cancelled visit's records are kept and marked), `doneOn` (calendar date or null), `ended` (null, or `how` `replaced`/`done`/`wrong`/`undone`, `on`, `byName`, `reason`, `byRecordId`), `allowed[]` (`change`, `remove`, `mark_done`, `mark_wrong`).
- **`Mouth`**: `patientId`, `ageYears`, `dentition` (`primary`, `mixed`, `permanent`), `milkTeeth[]` (numbers present where mixed), `dentitionBy` (`age` or `dentist`), `records[]` (**all**, the ended ones too), `notes[]` (`tooth`, `text`), `diagnoses[]` (`tooth`, `kind`, `text`; a `code` comes with the live list, B-01-03) and `dentitions[]`, each a record with its `events[]`, `versions[]` (`tooth`, `version`; the areas and the dentition are `0`; a tooth not named is at 0), `today` and `timeZone`, `writing` (null: read only; or `visitId`, its `day`, and `by` `dentist` or `assistant`). B-01-03 adds `settle[]` (teeth on which two merged charts disagree), B-01-06 `photos[]` (`AttachmentSummary` with `teeth[]`).
- **`ToothCommand`**: `commandId`, `deviceTime`, `kind` (`add`, `change`, `remove`, `mark_done`, `mark_wrong`, `note`, `diagnosis`, `dentition`, `undo`; B-01-03 adds `settle` with `keep[]`), `recordId` (the target's; the new one's for a note, a diagnosis and the dentition), for `add` the `item` and `parts[]` (`recordId`, `tooth` or `area`, `beside`, `role`: one record for each place, all or none of them) with `groupId` for a bridge, `baseVersions[]` (of the teeth it touches), `after[]` (the `commandId`s it was made after on the same device: on their teeth that command's result is its base, not `baseVersions`), `ends[]` (record ids the person saw and accepted), `wrongReason`, `diagnosisKind`, `dentition` and `milkTeeth[]` for those kinds, and the fields of the record.
- **`MouthCopy`** (what the patient gets; b 13): `takenOn`, `doctorName`, `clinicName`, `to` (`self`, `son`, `daughter`), `teeth[]` (`tooth`, `place`, `marks` for the drawing, `found[]`, `has[]`, `plan[]`, `words`), `whole[]` (scaling, dentures); a referred treatment says that another dentist does it. The sentences are written into the copy when it is sent, so a later change of wording changes no sent copy.

## Drawings
The prototype `spikes/s8-charts/prototype` (`vite build --mode visit`, one file; clinic and patient app in one bar). Approved states are pictures in [`design/screens/dental-chart/`](../../../design/screens/dental-chart/README.md).

## Contract

### The mouth in the visit
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open: empty, child, mixed, with records; the patient's chart | `GET /clinical/patients/:id/teeth` (new) | `visitId` (query, optional): the visit that is open, for `writing` and `allowed[]` | `Mouth`; one `dental.chart_viewed` audit row per open | 403 → «لا يحق لك رؤية مخطط الأسنان»; the rest of the visit works; 5xx → callout with retry | `clinical.notes.view`, «مرضاي فقط» as visits | B-01-02 |
| Press an item; several teeth; details; undo | `POST /clinical/visits/:id/teeth` (new) | `commands[]` (1–50 `ToothCommand`, each with its own `commandId` and `deviceTime`) | 200 with one result per command, in order: `applied[]` (`commandId`, `teeth[]`) and `refused[]` (`commandId`, `code`, `reason`, `tooth`, `teeth[]`, `recordIds[]`); one `mouth` for all of them (the records they wrote on or a refusal names, the `versions` of those teeth, the dentition); and `visit` (`version`, `updatedAt`, `writtenOn`: the version it was written on, null when nothing was). A client that held another version than `writtenOn` reads the visit again before it signs. The undo's sentence is composed by the client; signal `clinical.visit` | For the whole request: 403 `forbidden`, 403 `feature_unavailable`, 404. In `refused[]`, each command decided alone, those `after` a refused one refused with it (`earlier_refused`): `stale_tooth` with `teeth[]` and their records; `would_end` with `recordIds[]` when `ends[]` misses one; `impossible` with `reason` (`no_tooth`, `no_abutment`, `tooth_in_bridge`, `needs_surfaces`, `not_for_dentition`, `unknown_record`, `id_taken`, `nothing_to_undo`, `changed_elsewhere`, `not_allowed`, …) → the words in the line, nothing recorded; `visit_signed` (a command known before the signing still answers as the first time); `forbidden` (the dentist's alone); `command_id_taken` | own draft visit, specialty `dental`, `clinical.notes.write`; or `dental.chart.assist` **with** `clinical.notes.view`, in the dentist's draft (the answers carry the mouth) | B-01-02 |
| What will end; extracting for a patient on an anticoagulant | client, from the shared package and A-07's `alerts` | | | the server's `would_end` opens the same dialog | | B-01-05 |
| Extraction planned | the write above | `reason` or `reasonText` (≤ 80) | | `refused[]`: `missing_reason`. The reasons are a fixed list in `packages/dental-chart`, not a platform list: they are shown to patients and need no advisor list | | B-01-02 |
| Bridge, denture | the write above, one command | `parts[]` (`recordId`, `tooth`, `role`) and `groupId`; a denture one part with its `area` and `detail` `full` or `partial` | the units with one `groupId` | `impossible`, `no_abutment` | | B-01-02 |
| «تم اليوم», another date | the write above, `mark_done` | `doneOn` (1900 to today) | the same record, `done_here`, and what it ended | `refused[]`: `future_date` | | B-01-02 |
| Ending a wrong record of a signed visit | the write above, `mark_wrong` | `recordId`, `wrongReason` (≤ 200) | the record with `ended.how = wrong` | `refused[]`: `already_ended` | the visit's dentist | B-01-02 |
| Tooth note, diagnosis | the write above | `text` (≤ 300); `diagnosisKind` and `text` (≤ 200) | | lists hidden → free text only | dentist only | B-01-02 |
| Favourites, for adults and for milk teeth (improvement 1) | `GET`, `PUT /me/dental-favourites` (new) | `adult[]`, `child[]` (≤ 9 each) | the same | | `clinical.notes.write` | B-01-02 |
| Waiting to send; back online | the write above, in order | `deviceTime` | the same results; a command sent twice answers as the first time | the count falls; a refusal opens its row | | B-01-03 |
| Conflict: compare and choose | the write above with new `baseVersions` | the chosen version as `add` or `mark_wrong`, with its own `commandId` | the other version stays readable | 409 again when it moved again | | B-01-03 |
| Two merged charts disagree | `Mouth.settle[]`, the write above | `settle` with `keep[]`; what is not kept ends as `replaced` | the tooth leaves `settle[]` | | dentist | B-01-03 |
| Signing | `POST /clinical/visits/:id/sign` (A-07) | | a visit with tooth records, notes or diagnoses is not empty anywhere: `empty_visit`, `Visit.empty` and `ready`, «بانتظار التوقيع», `delete-empty`, and whether an arrived patient was seen (`seenAmong`) | the client holds the button until nothing waits | own visit | B-01-02 |
| Read only: signed, another specialty, support, entitlement off | the read above | | `writing` null, `allowed[]` empty | | `clinical.notes.view` | B-01-02 |
| The assistant's switch on the team page | A-01's permission routes | key `dental.chart.assist` | | | owner | B-01-02 |
| Admin web: the entitlement; dental lists | A-02's entitlement routes; `…/platform/clinical-lists/:key` (A-07) with key `dental_diagnoses`, hidden until it is reviewed and live (OD-17); until then a `code` is refused | | | as those pages | super admin | B-01-02, B-01-03 |
| Solid or flat (a 21): no WebGL, a slow device, the person's own choice kept on the device | none | | | both take the same records and give the same presses | | B-01-04 |

### Reading, printing and explaining
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Filters «الكل، الموجود، الخطة، عُمل عندنا» (b 1) | none: `Mouth.records` | | | | | B-01-07 |
| «المخطط في تاريخ سابق»; before the first record (b 2) | none: the shared function `mouthOn(records, day)` | | | read only, a bar with «عد إلى اليوم» in place of signing | | B-01-07 |
| Tooth history: empty, long, photos, ended, its milk tooth (b 3) | none: `records`, `notes`, `photos` of the place and of the tooth that shares it | | | | | B-01-07 |
| Open a photo | `POST /clinical/attachments/:id/link` (A-07) | | | as A-07 | `clinical.notes.view` | A-07 |
| Tag a photo at upload | `POST /clinical/patients/:id/attachments` (A-07) | gains `teeth[]` (≤ 52) | `AttachmentSummary` gains `teeth[]` | 400 `reason: unknown_tooth`, `teeth_not_allowed` (a reception upload); `teeth` answers empty to a member without `clinical.notes.view`, on every read | `clinical.attachments.upload` and `clinical.notes.view` | B-01-06 |
| Tag later | `PATCH /clinical/attachments/:id` (A-07) | gains `teeth[]` | as above; audited without numbers | 409 `stale`; `teeth_not_allowed` | `edit_attachment`, and `clinical.notes.view` to send or read `teeth` | B-01-06 |
| Teeth records into the note: preview, added, something new (b 5) | none for the text; `PUT /clinical/visits/:id/note` (A-07) saves it | the section gains `dentalRecords[]` (`recordId`, `version`) | the visit read gains `dentalInNote[]` (the same), so another device offers only what is new | as the note | own draft visit | B-01-06 |
| The note still holds a line whose record was changed or taken off (improvement 4); signing with records not in the note (improvement 3) | none: `dentalInNote[]` against `Mouth.records` | | | the text is never changed by the system; the sign dialog offers «أضفها ووقّع», which saves the note first | own draft visit | B-01-07 |
| Print: preview in colour and grey (b 6) | `POST /clinical/patients/:id/teeth/preview` (new) | `day` (today or an old one) | `PageData` with a new kind `dental_chart`: the marks of every tooth, the legend, the written list | 409 `not_sent_yet` is the client's own state | `clinical.notes.view` and `clinical.documents.print`, «مرضاي فقط»; audited as a view of the mouth. Reception prints the issued paper from «أوراق اليوم» like any other, never the preview | B-01-06 |
| Issue and print; print again | `POST /clinical/patients/:id/teeth/issue` (new); `POST /clinical/documents/:id/prints` (A-08) | `commandId`, `day`, `versions`, `signing` and `branchId` (the letterhead), as A-08's reports | `IssuedDocument` | 409 `stale` → the preview is read again; `no_signature_image` as A-08 | as above, a dentist | B-01-06 |
| «شرح للمريض»: choice, one tooth, whole mouth, before and after, child, summary, nothing, full screen (b 7–9) | none: the shared functions over `Mouth`; `sex` and age from the visit's `PatientHead` | | | opening is not stored; nothing is written (b 10) | as the read | B-01-07 |

### «ما يراه المريض» in the visit
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open: not signed, not sent, sent, opened, changed since, no account, withdrawn | `GET /clinical/visits/:id/release` (A-11b) | | gains `teeth`: null (no records), or the **chart's one** release of the mouth, whichever visit sent it: `Release` and `changes[]` (`tooth` or `area`, `item`, `how` `wrong`/`ended`/`new`) since the sent copy (improvement 5) | | `clinical.notes.view` | B-01-06 |
| Preview | `POST /clinical/visits/:id/release/teeth/preview` (new) | | `MouthCopy`; nothing is stored | 409 `not_signed`, `patient_archived` | `clinical.release`, own visit | B-01-06 |
| Send, send again | `PUT /clinical/visits/:id/release/teeth` (new) | `commandId`, `expectVersion`, `versions` (of the previewed mouth) | `Release`; without an account it waits; one release per chart, so a send from a later visit is its next version and replaces what the patient has; earlier versions are kept | 409 `stale` (someone recorded after the preview → a new preview), `not_signed`, `patient_archived` | as above | B-01-06 |
| Withdraw | `POST /clinical/visits/:id/release/teeth/withdraw` (new) | `commandId`, `expectVersion` | `Release` | 409 `stale` | as above, and the owner for one who left (OD-293) | B-01-06 |

### «مخطط أسناني» in the patient app
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The row in «ملفي»; «جديد»; a filter «الأسنان» | `GET /patient/papers` (A-11b) | | `Paper` gains the kind `teeth`, answered only to an app version that knows it (`x-shifa-app`): an older one decodes kinds strictly and would lose the whole list. From B-01-08 on the app turns a kind it does not know into the drawn row «حدّث التطبيق» | | patient; file | B-01-06 |
| Adult, child, a tooth pressed, nothing planned, no records | `GET /patient/papers/:id` (A-11b) | | gains `mouth` (`MouthCopy`); marks it opened; kept on the phone once opened | 410 `withdrawn` → the copy is erased, «لم يعد هذا المخطط متاحًا» | patient; file | B-01-06 |
| A newer copy came | the read above | | `version`; the phone shows what it had with «اعرض الأحدث» | | | B-01-08 |
| Offline, seen before or never; loading; error | none | | | «ترى ما حُفظ على هاتفك…»; «يحتاج اتصالًا»; retry | | B-01-08 |
| Push | A-11b's `paper` notice | | no clinical word, no tooth | | | B-01-06 |

## Rules the drawings settled
- Each event on a tooth keeps its own day, author and surfaces. A new caries beside an old one does not change the old one.
- Taking off a record of today gives back what it had ended, with its own day and details; it leaves `ended.how = undone` and is in no history.
- «تم اليوم» on a crown over an old crown ends the old one, which stays readable.
- `here_before` with an unknown day counts in the mouth from the day it was recorded.
- «عُمل عندنا» keeps missing and extracted teeth in the picture, so that the mouth is recognised.
- The explanation and the patient's copy never invent: caries without a plan says «يُناقش مع الطبيب».

- A printed mouth (`dental_chart`) never reaches the app as a document: `PUT /clinical/documents/:id/release` refuses the kind, and it has no switch in the app's settings. The patient's way is `MouthCopy` alone (b 13).

## Not in the contract
Splints, sextants, a denture's own teeth, and an extra tooth on the drawing (`beside` is stored): they wait for a dentist to ask for them.
