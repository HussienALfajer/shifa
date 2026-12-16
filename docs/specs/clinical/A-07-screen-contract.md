# A-07 screen-to-API contract

Status: Draft. Checkpoints 1–3 drawn in [A-07-01](../../slices/A-07-01-design-and-screen-contract.md) and approved by the owner (2026-12-16); final after the re-plan · Date: 2026-12-16 · Owner: product owner
Companion of [spec A-07](A-07-visit-and-clinical-record.md) (ADR-0047). Rows come from the drawings. After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
- One row per screen and state. A route used by several screens is listed once per screen, so each screen's needs stay visible. "Gap n" and "improvement n" point to the numbered items in the A-07-01 slice file; "criterion n" to the spec (30 and above are the amendments from A-07-01).
- **Owner** is the API slice that delivers and tests the row: A-07-02 (visits, auto open, the template engine and note draft, `clinical.*` keys, `allowed`, view and write audit), A-07-03 (vitals, BMI, ranges, clinical settings), A-07-04 (diagnoses, the curated list, search, favourites and recent, the problem list, the platform's clinical lists routes), A-07-05 (history, alerts, chart summary and timeline, merge of clinical rows), A-07-06 (phrases, «عباراتي», «نفس الزيارة السابقة», services, follow-up), A-07-07 (sign, lock, extraction, addenda, «بانتظار التوقيع»), A-07-08 (file storage and the upload protocol), A-07-09 (attachments, hide and restore, the expense photo). A field added to a route another slice builds names both: "A-07-02 (+ A-07-05 `summary`)".
- Each API slice proves its rows with contract tests: every field present with its type, every error and status answered as listed. The UI code slices (A-07-11 to A-07-15, after the component slice A-07-10) check every row against the built API before they code.
- **Decimals on the wire.** Every vital, range bound, BMI and dose quantity is a decimal string (`"37.9"`, `"130"`), never a JSON number; the server stores NUMERIC and checks scale (temperature and weight one place, the rest whole; criterion 8). The client's DecimalField (A-07-10) sends what it shows; nothing is rounded silently (OD-214).
- **The template engine on the client (analysis 4, recommendation for the owner to confirm at the re-plan).** The visit screen renders the note from the same definition package as the server (`@shifa/clinical-templates`, A-07-02): section order, labels' i18n keys, `linkId`s and limits come from the version named in `template` (`url|version`). The server is authoritative: it validates every section against that version and refuses unknown `linkId`s (400 `validation_failed` `reason: unknown_link_id`). A response saved under an older version renders with that version's definition (criterion 5).
- **Privacy (spec, "Money, abuse and privacy").** No patient name, file number, clinical text, diagnosis, allergen, value or file name in a URL, query string, realtime signal, log, span, error or audit data. Paths carry ids (UUIDs); query strings carry only ids, dates, keys and flags; searches send their text in a POST body (as A-03's `POST /patients/search`). Clinical text appears only in response bodies the member may read. Audit rows (criterion 28) carry ids, keys, section `linkId`s and before/after in the protected audit table only.
- **Validation** is 400 `validation_failed` with the field path and, where one rule has several causes, a `reason` key (no 422).
- **Times.** Instants are ISO date-times (UTC); answers drawn on a clock carry the branch's `timeZone` (OD-62). A paper date (attachments) and a resolve date are calendar dates (`2026-12-14`).
- **Shared answers, not repeated per row:** 401 `session_expired` → sign-in (the device keeps the draft and the upload queue; criterion 27); 403 `forbidden` → the screen's denied state where one is drawn, else the shell's "not allowed" page; 403 `support_read_only` on a write in a support session → the action is not offered there (`allowed` already omits it); 404 `not_found` for a chart outside «my patients only» or another branch the member does not hold (never 403, so existence is not revealed); a lost answer → the screen's offline state where one is drawn (criterion 27), else its error state; 5xx → the screen's error state with «إعادة المحاولة».
- **Online only** (criterion 27): opening a visit, signing, addenda, services, follow-up, history edits (gap 20), phrase edits, settings and the platform lists. Offline they show disabled with «يحتاج اتصالًا». **Offline capable on a device with the visit already open:** note text (criterion 27), diagnoses added from favourites, recent or free text (gap 9), vitals (gap 15) and queued uploads (criterion 23). Offline writes carry `commandId` (client UUID) and `deviceTime`; online the `commandId` is the idempotency key; a repeated `commandId` returns the stored result, one holding another write is 409 `command_id_taken` (as A-05 and A-06).
- **Stale writes.** The note is saved per section with each section's `version` (gap 2): 409 `stale_visit` returns only the conflicting sections; the others are saved. Other writes that depend on what the screen read carry `expectVersion`; 409 `stale` returns the fresh object.
- Labels of keys (states, reasons, types, severities, bands) come from i18n on the client; the API sends keys, never Arabic text, except text a person typed or a curated list's names (diagnoses, allergens, platform phrases), which are data.
- **`allowed`** (criterion 29): every visit, chart, history item and attachment answer carries `allowed[]`, the actions this member may take now (state, permission, own visit, signed, support session, online). The screen offers an action only when its key is present; offline the client additionally disables the online-only keys. Keys: `edit_note`, `copy_previous`, `add_vitals`, `add_diagnosis`, `edit_diagnosis`, `add_service`, `remove_service`, `book_follow_up`, `sign`, `add_addendum`, `attach`, `delete_empty`, `edit_history`, `end_history`, `confirm_self_reported`, `mark_reviewed`, `resolve_problem`, `hide_attachment`, `restore_attachment`, `edit_attachment`, `view_hidden`.
- **Permissions on the screen** come from `permissions[]` in `GET /auth/session`, which gains `clinical.intake.write`, `clinical.notes.write`, `clinical.attachments.upload`, `clinical.setup.manage` (`clinical.notes.view` exists). The server applies «my patients only» and branch scoping; the screen never filters for safety.

### Shared shapes
- **`PatientHead`**: `id`, `displayName`, `fileNumber`, `sex`, `age` (`years`, `months` under two, `estimated`), `ageBand` (`infant`, `child`, `adult`; criterion 9), `mergedInto` (null or `id`, `fileNumber`; gap 17).
- **`AlertChip`** (criterion 15; gap 4): `kind` (`allergy`, `no_known_allergy`, `allergy_not_recorded`, `chronic`, `anticoagulant`, `pregnancy`, `flagged`), `severity` (`critical` for a severe allergy, `warning` for chronic and anticoagulant, `info` for a flagged note and pregnancy, `none` for the two allergy statements), `label` (the agent, disease or note as typed or from the list), `detail` (reaction, expected date), `source` (`clinic`, `self_reported`; dashed on screen, gap 19), `historyItemId`. Ordered critical first; the header shows the first four and «+N».
- **`Section`** (a note answer): `linkId`, `text`, `version` (per section; gap 2), `copiedFrom` (null, or `visitId`, `doctorName`, `signedAt`; cleared by the first edit; improvement 1), `addendaCount` (improvement 4).
- **`VitalsSet`**: `id`, `takenAt`, `recordedBy` (`memberId`, `name`), `values` (`systolic`, `diastolic`, `pulse`, `temperature`, `weight`, `height`, `spo2`: each a decimal string or null), `bmi` (null, or `value`, `formulaVersion`, `category` (null under 18; gap 16)), `marks` (per value: `normal`, `high`, `low`, `unclassified` (no range for the band yet; gap 26)), `rangeSet` (`source` `platform`/`clinic`, `version`), `syncedLate` (sent from the device after reconnect; gap 15), `version`.
- **`Diagnosis`**: `id`, `kind` (`list`, `free_text`), `list` (null, or `codeSystem` `ICD-10`, `codeVersion` `2019`, `code`, `nameAr`, `nameEn`, `listVersion`, `lateral` (boolean; improvement 6)), `text` (free text), `laterality` (null, `right`, `left`, `both`), `certainty` (`confirmed`, `provisional`), `status` (`active`, `resolved`), `version`.
- **`Problem`** (the chart's problem list): `id`, `diagnosis` (as above without visit fields), `since` (the signing visit's date), `fromVisitId`, `resolved` (null, or `on`, `note`, `byName`), `version`.
- **`VisitService`**: `invoiceLineId`, `invoiceId`, `serviceId`, `name`, `quantity`, `price` (`Money` as A-06; absent without `billing.view`, never null), `addedByName`, `removable` (its invoice is a draft and the doctor added it; criterion 17).
- **`FollowUp`**: null, or `interval` (`1w`, `2w`, `1m`, `3m`, `other`), `date`, `appointment` (null, or `id`, `startsAt`, `state`).
- **`Addendum`**: `id`, `reason` (`correction`, `late_entry`, `result`, `other`), `otherReason` (≤ 80 characters, only with `other`; gap 7), `linkId` (null or the section it concerns; improvement 4), `text` (≤ 2,000), `author` (`memberId`, `name`), `at`. Immutable (gap 8).
- **`AttachmentSummary`**: `id`, `type` (`lab_result`, `outside_report`, `film_photo`, `photo`, `other`), `paperDate`, `visitId`, `fileName`, `mime`, `size`, `pages` (PDF), `width`, `height`, `uploadedBy` (`memberId`, `name`), `uploadedAt`, `afterSigning` (boolean; criterion 25), `hidden` (null, or `reason` (`other_patient`, `duplicate`, `unreadable`, `other`), `note`, `byName`, `at`; only with `view_hidden`), `allowed[]`, `version`.
- **`Visit`**: `id`, `patient` (`PatientHead`), `doctor` (`memberId`, `name`, `active` (false once the doctor left; gap 13)), `branchId`, `timeZone`, `appointment` (null, or `id`, `startsAt`, `queueNumber`, `inRoomSince`, `state` (A-04/A-05 key, e.g. `cancelled`, `no_show`; criterion 4)), `visitType` (`id`, `name`), `reasonForVisit` (reception's text, a hint under the chief complaint; gap 3), `state` (`draft`, `signed`), `empty` (no section text, vitals, diagnosis, service or attachment; gap 14), `template` (`url`, `version`), `sections[]` (`Section`), `vitals[]` (`VitalsSet`, newest first), `diagnoses[]`, `services[]` (`VisitService`), `followUp`, `attachments[]` (`AttachmentSummary`), `addenda[]` (oldest first), `alerts[]` (`AlertChip`), `summary` (the «من الملف» card: active allergies, chronic diseases, current medications, the last signed visit's date, doctor and diagnosis; improvement 3), `signed` (null, or `at`, `byName`), `createdAt`, `updatedAt`, `allowed[]`, `supportSession` (boolean).

## Drawings
"Shifa Screens · Clinic web", page "Proposals", below the A-06 rows: checkpoint 1 `A07Visit`, `A07Addendum`, `A07DiagnosisPicker`, `A07Phrases`, `A07Unsigned`, `A07Vitals`, sheets `A07SheetAlertChip`, `A07SheetDecimal`; checkpoint 2 `A07Chart`, `A07History`, `A07Attach`, `A07Gallery` (with the viewer), sheet `A07SheetUpload`; checkpoint 3 `A07ClinicalSettings`, `A07Extras` (expense photo, sign-out warning); each with `…Tablet` and `…Phone`. "Shifa Screens · Admin web", page "Proposals": `A07ClinicalLists`, `A07ClinicalListsPhone`. Each board's state panel lists the states named below.

## Contract: the doctor's visit (checkpoint 1, approved 2026-12-16)

### «الزيارة» (`A07Visit`)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Opened from «التالي» or «في الغرفة» (`opened`) | `POST /queue/:queueId/next` and `POST /queue/entries/:appointmentId/move` (A-05) open the visit as a side effect (criterion 2); the screen then reads `GET /clinical/visits/by-appointment/:appointmentId` (new) | | `Visit` (draft; vitals from the assistant; `reasonForVisit` as a hint; gap 3) | 404 `not_found` (no visit yet: the screen opens it with the next row) | `clinical.notes.view` | A-07-02 |
| Open a visit for an appointment in the room (fallback) or «زيارة بدون موعد» from the chart (`walkIn`) | `POST /clinical/visits` (new) | `patientId`, `appointmentId` (optional), `visitTypeId` (required without an appointment), `branchId` (the member's active branch) | `Visit`; an existing visit for the appointment is returned, never a second (criterion 1); the doctor joins the treating doctors (criterion 3) | 400 `validation_failed` `reason: appointment_not_in_room`; 403 `forbidden` (not a doctor role) | `clinical.notes.write` | A-07-02 |
| Read a visit (every state below) | `GET /clinical/visits/:id` (new) | | `Visit`; writes one `clinical.visit_viewed` audit row per open (criterion 28) | 404 `not_found` | `clinical.notes.view` | A-07-02 (+ A-07-03 `vitals`, A-07-04 `diagnoses`, A-07-05 `alerts`, `summary`, A-07-06 `services`, `followUp`, A-07-07 `addenda`, `signed`, A-07-09 `attachments`) |
| Typing: «يُحفظ…» / «محفوظ» (`draft`, `saving`) | `PUT /clinical/visits/:id/note` (new; at most 3 s after typing stops, criterion 7) | `commandId`, `deviceTime`, `sections[]` (`linkId`, `text`, `baseVersion`; only changed sections) | `sections[]` with new `version`s, `updatedAt` | 409 `stale_visit` with `conflicts[]` (`linkId`, `server` (`text`, `version`, `savedAt`, `byName`)) → the section shows both texts, «أبقِ نصّي» / «أبقِ المحفوظ», nothing merged (gap 2); 409 `visit_signed`; 400 `validation_failed` `reason: section_too_long` (4,000 characters) or `unknown_link_id` | `clinical.notes.write`, own visit | A-07-02 |
| Keep one text after a conflict (`conflict`) | `PUT /clinical/visits/:id/note` | the kept text with `baseVersion` = `server.version` | as above | as above | as above | A-07-02 |
| «نفس الزيارة السابقة» on a section (`copied`; improvement 1) | `GET /clinical/visits/:id/previous-section/:linkId` (new) | | `text`, `copiedFrom` (`visitId`, `doctorName`, `signedAt`) from the chart's last signed visit by any doctor; the screen fills the section and saves with `copiedFrom` | 404 `no_previous` → the button is hidden (`copy_previous` absent); never on the chief complaint, vitals or diagnoses | `clinical.notes.write` | A-07-06 |
| Undo the copy («تراجع عن النسخ») | `PUT /clinical/visits/:id/note` | the section's previous text, `copiedFrom: null` | | | | A-07-06 |
| Platform phrases and «عباراتي» chips under each section | `GET /clinical/phrases?template=shifa:core/visit-note` (new) | | `sections[]` (`linkId`, `mine[]` (`id`, `label`, `text`, `useCount`, `lastUsedAt`, in the doctor's order), `platform[]` (`id`, `text`, `hidden` (improvement 7)), `listVersion`) | | `clinical.notes.write` | A-07-06 |
| A phrase used (improvement 8) | `POST /me/phrases/:id/used` (new; fire and forget, queued offline) | `commandId` | 204 | | own | A-07-06 |
| «احفظ النص المحدد في عباراتي» | see «عباراتي» below | | | | | A-07-06 |
| Vitals block, «سجّل العلامات» | opens `A07Vitals` | | | | | A-07-12 |
| Diagnosis card, «أضف تشخيصًا» | opens `A07DiagnosisPicker` | | | | | A-07-12 |
| Change certainty or side, remove (row menu) | `PATCH /clinical/visits/:id/diagnoses/:diagnosisId`, `DELETE /clinical/visits/:id/diagnoses/:diagnosisId` (new) | `expectVersion`, `certainty`, `laterality` | `Diagnosis` | 409 `visit_signed`; 400 `validation_failed` `reason: not_lateral` (side on a diagnosis without one) | `clinical.notes.write`, own visit | A-07-04 |
| Services: «معاينة» from the type, quick chips, «من قائمة الأسعار» (gap 5) | `GET /billing/services?branchId=` and `GET /billing/services/frequent?doctorMemberId=&branchId=` (A-06) | | `BranchService` items; prices only with `billing.view` | | `clinical.notes.write` | A-06-04a, A-06-04b |
| Add a service | `POST /clinical/visits/:id/services` (new) | `commandId`, `serviceId`, `quantity` | `VisitService`; the line lands on the appointment's draft invoice (created if none; a new draft when it is issued; criterion 17) | 409 `visit_signed`; 404 `not_found` (an archived service) | `clinical.notes.write`, own visit | A-07-06 |
| Remove a service | `DELETE /clinical/visits/:id/services/:invoiceLineId` (new) | | 204 | 409 `invoice_not_draft` → «صدرت الفاتورة؛ اطلب من الاستقبال»; 403 `forbidden` (a line reception added) | `clinical.notes.write`, own visit | A-07-06 |
| Follow-up: interval and the nearest free time (`followUp`) | `GET /scheduling/free-time?branchId=&doctorId=&typeId=&from=&to=` (A-04) | the date from the interval | the first free start → «أقرب وقت متاح 10:30» | | `appointments.view` | A-04 (existing) |
| «احجز المتابعة» | opens A-04's booking prefilled; booking posts `POST /appointments` (A-04) with `followUpOfVisitId` (new field) | | the appointment; the visit's `followUp.appointment` (criterion 18) | A-04's errors on the booking screen | `appointments.manage` | A-07-06 (+ A-04 field) |
| «التالي: 15» in the bar (improvement 2) | `POST /queue/:queueId/next` (A-05) | | as A-05; the visit stays a draft (gap 1) | as A-05 | `queue.call` | A-05 (existing) |
| «توقيع»: the question | client (what locks, the problem list entry) | | | | `sign` in `allowed` | A-07-11 |
| «توقيع»: confirm (`signed`) | `POST /clinical/visits/:id/sign` (new) | `expectVersion` (the visit's `updatedAt` token) | `Visit` (signed; vitals to observations, diagnoses to conditions, active diagnoses onto the problem list; criteria 13, 19) | 400 `validation_failed` `reason: empty_visit` (no chief complaint and no diagnosis) → field error and callout (`signRefused`); 409 `stale` with `Visit`; 409 `visit_signed`; 403 `forbidden` (not the visit's doctor) | `clinical.notes.write`, own visit, online | A-07-07 |
| Any write after signing | every write route above | | | 409 `visit_signed` → the screen reloads as signed | | A-07-07 (database guard too) |
| Another doctor's draft (read-only) | `GET /clinical/visits/:id` | | `allowed` without edit keys; a callout names the doctor | | `clinical.notes.view` | A-07-02 |
| Appointment cancelled or no-show with content | `GET /clinical/visits/:id` | | `appointment.state` → a badge «أُلغي الموعد»; the visit stays (criterion 4) | | | A-07-02 |
| Offline (`offline`) | the device store (A-07-15): the draft per visit in IndexedDB | | page banner «غير متصل · حُفظ على الجهاز»; sign, services, follow-up disabled with the reason; on reconnect the note is sent with its `baseVersion`s | conflict as above | | A-07-15 |
| Reception without `clinical.notes.view` | `GET /clinical/visits/:id` | | 403 `forbidden` → EmptyState; «إرفاق ملف» still offered with `clinical.attachments.upload` | | | A-07-02 |
| Support session (read-only banner) | `GET /clinical/visits/:id` | | `supportSession: true`, no write keys in `allowed`; the read is audited as a support read | | support grant | A-07-02 |
| Loading, error | `GET /clinical/visits/:id` | | Skeleton; EmptyState with retry | | | A-07-02 |
| Visit changed on another device (realtime) | Centrifugo `clinical:<tenant>:<visitId>` (new; A-05-05's server) | | signal `{ kind: "clinical.visit", visitId, version }` after commit → refetch; an open section with unsaved text is not overwritten (conflict on save) | | `clinical.notes.view` | A-07-02 |

### «الملحق» (`A07Addendum`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The dialog over a signed visit | `GET /clinical/visits/:id` | | `sections[]` with `linkId` for «على قسم (اختياري)», `addenda[]` | | `add_addendum` in `allowed` | A-07-07 |
| Save (`saving`, `saved`) | `POST /clinical/visits/:id/addenda` (new) | `commandId`, `reason`, `otherReason` (required with `other`, ≤ 80; gap 7), `linkId` (optional; improvement 4), `text` (1–2,000) | `Addendum`; the section marked «عليه ملحق»; when the author is not the visit's doctor, that doctor is notified (gap 8) | 400 `validation_failed` `reason: missing_reason` / `missing_other_reason` / `text_too_long`; 409 `visit_not_signed`; online only | `clinical.notes.write`, any doctor who may view the chart (criterion 20) | A-07-07 |
| Closing with unsaved text | client (AlertDialog; nothing kept on the device; gap 8) | | | | | A-07-11 |
| Offline, server error | client | | save disabled «لا يُحفظ على الجهاز»; on 5xx the text stays in the dialog | | | A-07-11 |
| The assistant | `GET /clinical/visits/:id` | | no `add_addendum` → no button, a read-only note | | | A-07-07 |

### «منتقي التشخيص» (`A07DiagnosisPicker`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (before typing): this patient's problems, «مفضلتي», «آخر ما استعملت» (improvement 5) | `GET /clinical/diagnoses/start?patientId=` (new) | `patientId` | `list` (`state` `live`/`hidden`, `version`, `reviewedByName`, `reviewedOn`; gap 6), `problems[]` (`Problem`, active), `favourites[]`, `recent[]` (≤ 10, last 90 days; each a `Diagnosis` without visit fields) | | `clinical.notes.write` | A-07-04 |
| Search: Arabic (normalised), English, code (`search`, `normalised`, `code`, `english`) | `POST /clinical/diagnoses/search` (new; text in the body) | `query` (≥ 2 characters), `limit` (≤ 20) | `items[]` (`code`, `nameAr`, `nameEn`, `lateral`, `listVersion`, `match` (ranges of the matched part for bold; never colour), `favourite`, `inVisit` (with `visitId` in the body)) | 409 `list_hidden` → search off, free text only | `clinical.notes.write` | A-07-04 |
| No result | as above | | `items: []` → EmptyState and «أضف "…" نصًا حرًا» | | | A-07-04 |
| Add to the visit (`added`) | `POST /clinical/visits/:id/diagnoses` (new) | `commandId`, `deviceTime`, `kind`, `code` + `listVersion` or `text`, `laterality`, `certainty` | `Diagnosis`; toast «يُضاف إلى المشكلات عند التوقيع» | 409 `duplicate_diagnosis` → «موجود في الزيارة؛ غيّر الدقة أو الجهة في سطره» (gap 10); 400 `validation_failed` `reason: not_lateral`; 409 `visit_signed` | `clinical.notes.write`, own visit | A-07-04 |
| Favourite on, off | `PUT /me/diagnosis-favourites/:code`, `DELETE …` (new; tenant-scoped) | | 204 | | `clinical.notes.write` | A-07-04 |
| List not active (`hidden`) | `GET /clinical/diagnoses/start` | | `list.state: hidden` → free text, favourites (free-text ones) and recent | | | A-07-04 |
| Offline (gap 9) | the device store: favourites and recent from the last read | | list search off; free text on; additions kept in the visit's draft and sent with `commandId` on reconnect | 409 `duplicate_diagnosis` on replay → shown on the row | | A-07-15 |
| «حُلّت» on a problem (`resolve`, `resolved`) | `POST /clinical/problems/:id/resolve` (new) | `expectVersion`, `on` (date, ≤ today), `note` (optional, ≤ 200) | `Problem` | 409 `stale`; 400 `validation_failed` `reason: future_date` | `clinical.notes.write` | A-07-04 |

### «عباراتي» (`A07Phrases`)
Phrases are the doctor's own across every clinic they work in (gap 11, approved): stored per person, not per tenant. This is the one A-07 table outside tenant RLS; it holds only text the doctor typed into it (never filled from a patient's record by the server), is readable and writable only by its person, and A-07-06 reviews it with the isolation rules (a test proves that no other person and no tenant-scoped query reaches it).

| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List by section (`list`, `mostUsed`, `search`) | `GET /me/phrases?template=shifa:core/visit-note` (new) | | `sections[]` (`linkId`, `count`, `limit` (50; gap 12), `mine[]` (`id`, `label`, `text`, `position`, `useCount`, `lastUsedAt`), `platform[]` (`id`, `text`, `hidden`)); sort «ترتيبي» / «الأكثر استعمالًا» and search on the client | | a doctor role in any clinic | A-07-06 |
| New, from selected text (`new`, `fromSelection`) | `POST /me/phrases` | `linkId`, `label` (optional, ≤ 24), `text` (1–500) | the phrase | 409 `duplicate_phrase` → field error; 409 `phrase_limit` (50 per section) | own | A-07-06 |
| Edit, move to another section | `PATCH /me/phrases/:id` | `expectVersion`, `label`, `text`, `linkId` | the phrase («الزيارات السابقة لا تتغيّر») | 409 `stale`; 409 `duplicate_phrase` | own | A-07-06 |
| Reorder | `PUT /me/phrases/order` | `linkId`, `ids[]` | 204 | 400 `validation_failed` `reason: ids_mismatch` | own | A-07-06 |
| Delete, undo | `DELETE /me/phrases/:id`; undo `POST /me/phrases/:id/restore` (within 10 s) | | 204 / the phrase | 410 `gone` after the window | own | A-07-06 |
| Hide or show a platform phrase (improvement 7) | `PUT /me/phrases/platform/:phraseId/hidden`, `DELETE …` | | 204 | | own | A-07-06 |
| Offline | the device store | | phrases keep working in the visit; saving disabled | | | A-07-15 |

### «بانتظار التوقيع» (`A07Unsigned`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The count on «دوري» and the tab | `GET /queue/mine` (A-05) gains `unsignedCount` | | the badge (drafts older than `clinical.unsigned_after_hours`, not empty) | | `clinical.notes.write` | A-07-07 (+ A-05 field) |
| The doctor's list (`list`, `empty`) | `GET /clinical/visits/unsigned` (new) | | `afterHours`, `overdue[]` (oldest first: `visitId`, `patient` (`displayName`, `fileNumber`), `startedAt`, `visitType`, `ageHours`, `ready` (chief complaint or diagnosis; criterion 19)), `today[]` (not counted; improvement 10), `empty[]` (not counted; gap 14) | | `clinical.notes.write` | A-07-07 |
| Quick review panel (`review`; improvement 9) | `GET /clinical/visits/:id` | | the visit read-only; «التالية: 2 من 3» from the list order | | | A-07-12 |
| Sign from the panel | `POST /clinical/visits/:id/sign` | as in «الزيارة» | the count drops; toast | as in «الزيارة» | | A-07-07 |
| «احذف الفارغة» (gap 14) | `POST /clinical/visits/delete-empty` (new) | `visitIds[]` | `deleted` (count) | 409 `not_empty` with `visitIds[]` (something was added meanwhile; those are kept) | own visits | A-07-07 |
| Owner: per doctor (`owner`) | `GET /clinical/visits/unsigned/by-doctor` (new) | | `doctors[]` (`memberId`, `name`, `active` (false: «غادر العيادة»; gap 13), `count`, `oldestHours`) | | `clinical.setup.manage` | A-07-07 |
| Offline | the device store | | the list as loaded; signing disabled | | | A-07-15 |

### «العلامات الحيوية» (`A07Vitals`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open from the queue card or the visit | `GET /clinical/vitals/context?patientId=&visitId=` (new; `visitId` optional) | | `ageBand`, `ranges` (per vital: `low`, `high` or null (`unclassified`), `source`, `version`; gap 26), `limits` (plausible, fixed; criterion 9), `previous[]` (the last five sets: `takenAt`, `values`; improvement 12), `bmiFormulaVersion` | | `clinical.intake.write` | A-07-03 |
| Live marks and BMI while typing | client from `ranges` and the formula in `@shifa/clinical-templates` (A-07-03 exports it) | | «مرتفع ↑» / «منخفض ↓», BMI, «لا يُحسب دون الطول», no category under 18 (gap 16) | | | A-07-12 |
| Decimal slip «هل تقصد 37.9؟» (improvement 11) | client rule | | | | | A-07-12 |
| Save (`saving`, `saved`; a second set in the same visit) | `POST /clinical/vitals` (new) | `commandId`, `deviceTime`, `patientId`, `visitId` (from the queue card: the appointment's visit, opened if none; criterion 2), `appointmentId` (when no visit yet), `takenAt`, `values` (decimal strings) | `VitalsSet` (marks and BMI by the server) and `visitId` | 400 `vital_implausible` with `fields[]` (`name`, `min`, `max`) → field errors naming the limits; 400 `validation_failed` `reason: scale` (e.g. two decimals of temperature); 409 `visit_signed` | `clinical.intake.write` | A-07-03 (+ A-07-02 open on first vitals) |
| Offline (gap 15) | the device store; the same `POST` replayed with `commandId` and the real `takenAt` | | plausibility checked on the device; «بعد المزامنة» on the set for the doctor (`syncedLate`) | `vital_implausible` on replay → shown on the set with «صحّح» | | A-07-15 |
| Error | | | values kept in the dialog; retry | | | A-07-12 |

### Component sheets (`A07SheetAlertChip`, `A07SheetDecimal`)
No routes. Props as drawn: AlertChip (`AlertChip` above), VitalTile with trend (a `VitalsSet` value, its mark and the last five values), NoteSection (a `Section` with phrase chips), DecimalField (OD-214: `value` text, `onValueChange`, `scale`, `min`, `max`, `unit` or `prefix`, `allowNegative`, `size`, `disabled`, `readOnly`, `label`, `hint`, `error`), GroupedPicker (groups, options with `match` ranges, a free-text row). Built in A-07-10.

## Contract: the chart, history and attachments (checkpoint 2, approved 2026-12-16)

### «ملف المريض · السجل السريري» (`A07Chart`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Header and alert chips | `GET /patients/:id` (A-03) and `GET /clinical/patients/:id/alerts` (new) | | `PatientHead`, `alerts[]` (`AlertChip`) | | `clinical.notes.view` (absent otherwise: no chips) | A-07-05 |
| Summary cards (`summary`) | `GET /clinical/patients/:id/summary` (new; one audit row `clinical.chart_viewed`) | | `problems[]` (active), `medications[]` (current: `name`, `dose`, `anticoagulant`), `lastVisits[]` (3), `vitalsTrend` (per vital: last ten `takenAt`, `value`, `mark`, the band's range; improvement 14), `reviewedHistory` (null, or `byName`, `on`; improvement 16), `allowed[]` | | `clinical.notes.view` | A-07-05 (+ A-07-03 `vitalsTrend`) |
| Timeline with filters (`summary`, `filtered`, `noMatch`) | `GET /clinical/patients/:id/timeline?type=&doctorId=&before=` (new; keyset paging by month) | `type` (`all`, `visits`, `files`), `doctorId`, `before` | `items[]` (`kind` `visit`/`attachment`, `at`, visit: `visitId`, `visitType`, `doctorName`, `state`, `hasAddenda`, `diagnosisLabel`; attachment: `AttachmentSummary`), `doctors[]` (for the filter), `next` | | `clinical.notes.view` | A-07-05 (+ A-07-09 attachments) |
| Read a visit in its row (improvement 13) | `GET /clinical/visits/:id/brief` (new) | | `chiefComplaint`, `diagnoses[]` (labels), `vitals` (the last set) | | `clinical.notes.view` (audited as a view) | A-07-05 |
| New patient (empty) | as above | | empty arrays → EmptyState per card | | | A-07-05 |
| Merged chart (gap 17) | `GET /clinical/patients/:id/timeline` | | items from the merged chart carry `fromFileNumber` → «من 10241»; history and problems combined once by the merge | | | A-07-05 (merge in A-03's `POST /patients/:keepId/merge`) |
| Reception (no `clinical.notes.view`) | | | 403 `forbidden` → EmptyState with «إرفاق ملف» (`clinical.attachments.upload`) | | | A-07-05 |
| Owner with the toggle off (OD-106; gap 18) | | | 403 `forbidden` `reason: clinical_toggle_off` → EmptyState naming the toggle and that opens are audited | | | A-07-05 |
| Support session, loading, error | as above | | read-only; Skeleton; retry | | | A-07-05 |

### «التاريخ المرضي» (`A07History`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Items by type (`items`, `empty`, `nka`) | `GET /clinical/patients/:id/history` (new) | | `noKnownAllergy` (null, or `since`, `byName`), `items[]` (`id`, `type` (`allergy`, `chronic`, `medication`, `surgery`, `family`, `social`, `pregnancy`), fields per type (allergy: `agent`, `reaction`, `severity`; chronic: `code` or `text`, `sinceYear`; medication: `name`, `dose`, `anticoagulant`; surgery: `name`, `year`; pregnancy: `expectedDate`), `flagged`, `source`, `recordedBy`, `recordedAt`, `ended` (null, or `on`, `reason`, `byName`), `revisions` (count), `allowed[]`, `version`), `reviewed` (null or `byName`, `on`) | | `clinical.notes.view` | A-07-05 |
| Common agents in the allergy editor (improvement 15) | `GET /clinical/lists/allergens` (new) | | `state` (`live`/`hidden`), `items[]` (`id`, `nameAr`, `nameEn`) | | `clinical.intake.write` | A-07-05 |
| Add an item (`newAllergy`, `chronic`, `anticoagulant`, `pregnancy`) | `POST /clinical/patients/:id/history` (new) | `type`, the type's fields, `flagged` | the item; an allergy while «لا حساسية معروفة» ends that statement the same day (gap 20) | 409 `duplicate_agent` (gap 20); 400 `validation_failed` (`reason: expected_date_past` for pregnancy) | `clinical.intake.write` | A-07-05 |
| «لا حساسية معروفة» | `PUT /clinical/patients/:id/history/no-known-allergy` (new) | | `noKnownAllergy` | 409 `allergies_recorded` (an active allergy exists) | `clinical.intake.write` | A-07-05 |
| Edit, flag (`edited`) | `PATCH /clinical/history/:itemId` (new) | `expectVersion`, the changed fields, `flagged` | the item, `revisions` + 1 | 409 `stale` | `clinical.intake.write` | A-07-05 |
| Edit history (`history`) | `GET /clinical/history/:itemId/revisions` (new) | | `revisions[]` (`at`, `byName`, the fields then) | | `clinical.notes.view` | A-07-05 |
| «لم يعد قائماً» (`ended`) | `POST /clinical/history/:itemId/end` (new) | `expectVersion`, `on`, `reason` (required, ≤ 200) | the item; never deleted (criterion 14) | 400 `validation_failed` `reason: missing_reason` | `clinical.intake.write` | A-07-05 |
| «أكّده» on a self-reported item (gap 19) | `POST /clinical/history/:itemId/confirm` (new) | `expectVersion` | the item with `source: clinic`, `confirmedBy` | 409 `not_self_reported` | `clinical.notes.write` | A-07-05 |
| «راجعتُه اليوم» (improvement 16) | `POST /clinical/patients/:id/history/reviewed` (new) | | `reviewed` | | `clinical.intake.write` | A-07-05 |
| Offline (gap 20) | the device store | | read-only as last loaded; editing disabled | | | A-07-15 |

### «إرفاق ملف» (`A07Attach`) and the upload protocol
The protocol (A-07-08), one request at a time per file, after [tus 1.0] and draft-ietf-httpbis-resumable-upload:
1. **Session.** `POST /files/uploads` with `purpose` (`attachment`, `expense_photo`), `declaredMime`, `size` (bytes after resizing), `sha256` (whole file) → `uploadId`, `chunkSize` (1 MiB), `offset` (0), `expiresAt` (24 h). Errors: 400 `file_too_large` (20 MB; `maxBytes`), 400 `unsupported_type` (declared type outside JPEG, PNG, WebP, PDF), 429 `attachments_daily_limit` (50 per chart per day; with `patientId` for `attachment`), 429 `rate_limited` (`retryAfter`). The file name travels in the body only and is stored encrypted with the object's metadata.
2. **Chunk.** `PUT /files/uploads/:uploadId/chunks` with headers `Upload-Offset` and the chunk body → `offset`. 409 `offset_mismatch` with the server's `offset` → the client resends from it. 410 `upload_expired`.
3. **Resume.** After a cut or on reconnect: `GET /files/uploads/:uploadId` → `offset`, `expiresAt`; the client sends the rest (criterion 23).
4. **Commit.** `POST /files/uploads/:uploadId/commit` → `fileId`, `mime` (sniffed by content), `pages` (PDF), `width`, `height`, `thumbnail` (made by the server for images; a PDF gets a page icon, never rendered server-side). 400 `unsupported_type` when the content is not what it claims or is HEIC; 400 `checksum_mismatch` → restart.
5. **Use.** The committed `fileId` is attached by `POST /clinical/patients/:id/attachments` or an expense (below); an uncommitted or unused upload is deleted after `expiresAt`.
6. **Open.** `POST /clinical/attachments/:id/link` → `url` (signed, single file, ≤ 5 minutes, no patient or file name in it), `expiresAt`; each call writes one `clinical.attachment_opened` audit row (criterion 24).

| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The form: type, paper date, optional visit | `GET /clinical/patients/:id/attach-context` (new) | | `visits[]` (today's and the last five: `id`, `startedAt`, `doctorName`; empty for reception: only today's visit id when one exists), `todayCount`, `dailyLimit` | | `clinical.attachments.upload` | A-07-09 |
| Choose, resize, rotate (improvement 18) | client (long side 2560 px, JPEG) | | «4032×3024 · 6.1 MB ← 2560×1920 · 1.2 MB»; PDF page count from the file | | | A-07-14 |
| Up to ten files at once (gap 21) | one upload session per file, sequential | | a row per file | `attachments_daily_limit` stops the rest with the count | | A-07-14 |
| Uploading, cut, resumed (`uploading`, `cut`, `resumed`) | steps 2–3 | | progress from `offset / size` | as in the protocol | | A-07-08 |
| Offline queued, failed with retry (`queued`, `failed`) | the device store (IndexedDB: the blob, the form fields, `uploadId` when known) | | dashed row; retry; kept until sent or removed | | | A-07-14 |
| Too large, HEIC (`tooBig`, `heic`) | client first, server step 1/4 | | field errors with how to fix | `file_too_large`, `unsupported_type` | | A-07-14 |
| Attach (`done`) | `POST /clinical/patients/:id/attachments` (new) | `commandId`, `fileId`, `type`, `paperDate`, `visitId` (optional) | `AttachmentSummary` (`afterSigning` when the visit is signed; criterion 25); opens a visit when it is the first for today's appointment in the room (criterion 2) | 404 `file_not_found` (expired); 400 `validation_failed` `reason: paper_date_future` | `clinical.attachments.upload` | A-07-09 |
| The tray in the top bar after closing (gap 22; improvement 17) | client | | count and progress of running and queued uploads | | | A-07-14 |

### «المعرض والعارض» (`A07Gallery`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Gallery, filtered (`gallery`, `filtered`, `empty`) | `GET /clinical/patients/:id/attachments?type=&includeHidden=` (new) | `type`, `includeHidden` (owner only) | `items[]` (`AttachmentSummary`, newest first), `hiddenCount` (with `view_hidden`) | 400 `validation_failed` `reason: include_hidden_not_allowed` | `clinical.notes.view`; reception: only own uploads' names and state (criterion 22) | A-07-09 |
| Thumbnails | `GET /clinical/attachments/:id/thumbnail` (new; private cache 5 min) | | the thumbnail bytes | 404 | as above | A-07-09 |
| Open in the viewer, previous and next (improvement 19) | `POST /clinical/attachments/:id/link` (protocol step 6) | | `url`, `expiresAt`; the order from the gallery list | 404; a failed or expired link → «تعذّر فتح الملف» with retry (a new link) | `clinical.notes.view` | A-07-08, A-07-09 |
| «تعديل البيانات» (improvement 20) | `PATCH /clinical/attachments/:id` (new) | `expectVersion`, `type`, `paperDate`, `visitId` | `AttachmentSummary`; audited before/after | 409 `stale` | `edit_attachment` in `allowed` (uploader or the patient's doctor) | A-07-09 |
| «أُرفق خطأً» (`hide`, `hidden`) | `POST /clinical/attachments/:id/hide` (new) | `reason`, `note` (required with `other`, ≤ 200) | `AttachmentSummary` (hidden); toast with «تراجع» (restore by the hider within 10 s) | 403 `forbidden` `reason: hide_window_passed` (an uploader after 24 h; gap 23) | `hide_attachment`: the uploader within 24 h, or a doctor of the patient | A-07-09 |
| Owner sees hidden, restores (`ownerHidden`, `restored`) | `POST /clinical/attachments/:id/restore` (new) | | `AttachmentSummary` | | `clinical.setup.manage` | A-07-09 |
| Offline (gap 24) | | | banner; files not viewable; nothing cached on the device | | | A-07-14 |

### Upload sheet (`A07SheetUpload`)
No routes. UploadRow (`fileName`, `size`, `resized`, `pages`, `progress`, `state` (`ready`, `uploading`, `paused`, `queued`, `failed`, `done`, `rejected_size`, `rejected_type`), `onRetry`, `onRemove`; `aria-live` on state) and AttachmentThumb (an `AttachmentSummary` with `selected`, `loading`). Built in A-07-10.

## Contract: owner, super admin and other screens (checkpoint 3, approved 2026-12-16)

### «الإعدادات السريرية» (`A07ClinicalSettings`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Ranges and period (`defaults`, `clinicValues`) | `GET /clinical/settings` (new) | | `ranges[]` (`vital`, `band`, `low`, `high`, `source` (`platform`, `clinic`, `pending_review` (child bands until the advisor reviews them; gap 26)), `setBy`, `setOn`), `platform` (`version`, `reviewedByName`, `reviewedOn`, `newVersion` (null or the version waiting; gap 26)), `limits` (plausible, fixed), `unsignedAfterHours`, `version` | | `clinical.setup.manage` (support: read) | A-07-03 |
| Save (`edited`, `invalid`, `saving`, `saved`) | `PUT /clinical/settings` (new) | `expectVersion`, `ranges[]` (only clinic values; `low`/`high` decimal strings or null to restore the default), `unsignedAfterHours` (4–72) | the settings; changes apply to new readings only (gap 25) | 400 `validation_failed` with `fields[]` (`reason: low_above_high`, `outside_limits`, `hours_range`); 409 `stale` | `clinical.setup.manage` | A-07-03 |
| A new platform version (gap 26) | `POST /clinical/settings/accept-platform-version` (new) | `version` | the settings: clinic values stay, the rest follow | 409 `stale` | `clinical.setup.manage` | A-07-03 |
| The sample tile (improvement 21) | client | | VitalTile with the edited range | | | A-07-15 |
| «سجل التغييرات» (improvement 22) | `GET /clinical/settings/changes?before=` (new; from the audit table, ids and values only) | | `items[]` (`at`, `byName`, `key` (`range:<vital>:<band>` or `unsigned_after_hours`), `before`, `after`), `next` | | `clinical.setup.manage` | A-07-03 |
| A manager without the permission, support, loading, error | | | 403 → denied state; read-only; Skeleton; retry | | | A-07-03 |

### The expense photo and the sign-out warning (`A07Extras`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| «صورة الإيصال (اختياري)» uploading, ready, failed (OD-196; gap 28) | the upload protocol with `purpose: expense_photo` | | UploadRow; «ينتظر الصورة…» holds saving while it runs; «احفظ دون الصورة» after a failure | as in the protocol | `billing.cash.session` | A-07-08 |
| Save the expense with the photo | `POST /billing/sessions/:id/expenses` (A-06) gains `photoFileId` (optional) | | the movement gains `photo` (null or `fileId`) → «الإيصال» on its line | 404 `file_not_found` → saved without the photo, «أرفق الصورة لاحقًا» | `billing.cash.session` | A-07-09 (+ A-06 field) |
| Attach the photo later from the line (gap 28) | `PUT /billing/movements/:id/photo` (new) | `fileId` | the movement | 409 `not_expense`; 409 `session_closed` after approval | the session's cashier or `billing.cash.approve` | A-07-09 |
| Open the photo | `POST /billing/movements/:id/photo/link` (new; same rules as step 6) | | `url`, `expiresAt` | | `billing.cash.session` (own) or `billing.cash.approve` | A-07-09 |
| Sign-out warning (online, sending then out, offline, delete question; gap 27; improvement 23) | client: the device store lists unsent note text (visit, section `linkId`), queued vitals and diagnoses, queued uploads (name, size); `POST /auth/sign-out` (A-01) after | | «أرسلها ثم اخرج» sends then signs out; offline «اخرج وأبقِها على الجهاز» keeps them encrypted with a key bound to the member on this device (sent when that member signs in again; another member neither sees nor sends them); «اخرج واحذفها من الجهاز» asks again and names what is lost | | | A-07-15 |

### «القوائم السريرية» (admin web, `A07ClinicalLists`)
Versions of each list are defined in code with their content (gap 30); the review record, the live version and the hidden state are stored on the platform (not per tenant). One version is live for every clinic at a time; a saved diagnosis keeps its `listVersion` and renders with it; hiding a list returns doctors to free text and favourites (a kill switch).

| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Tabs and the list's state (gap 29) | `GET /platform/clinical-lists` (new) | | `lists[]` (`key` (`diagnoses`, `allergens`, `phrases`, `vital_ranges`), `live` (null or version), `hidden`) | | super admin | A-07-04 |
| Versions (`none`, `pending`, `reviewed`, `enabled`, `upgrade`) | `GET /platform/clinical-lists/:key/versions` (new) | | `versions[]` (newest first: `version`, `count`, `source` (i18n key and the code system, e.g. `ICD-10 2019`), `state` (`pending_review`, `reviewed`, `live`, `previous`), `review` (null, or `reviewerName`, `reviewedOn`, `note`), `enabled` (null, or `at`, `byName`, `reason`)) | | super admin | A-07-04 (+ A-07-03 `vital_ranges`, A-07-05 `allergens`, A-07-06 `phrases` as each list's code lands) |
| Browse a version | `GET /platform/clinical-lists/:key/versions/:version/items?page=` (new) | | `items[]` (the list's fields), `next` | | super admin | A-07-04 |
| «ما تغيّر» (`diff`; improvement 24) | `GET /platform/clinical-lists/:key/versions/:version/diff?from=` (new) | `from` (the live version by default) | `added[]`, `renamed[]` (`code`, `before`, `after`), `removed[]`, counts | 404 `not_found` | super admin | A-07-04 |
| «سجّل المراجعة» (`review`) | `POST /platform/clinical-lists/:key/versions/:version/review` (new) | `reviewerName`, `reviewedOn`, `note` (≤ 500) | the version (`reviewed`) | 400 `validation_failed` (`reason: future_date`); 409 `already_reviewed` | super admin | A-07-04 |
| «فعّلها للعيادات» (`enable`) | `POST /platform/clinical-lists/:key/versions/:version/enable` (new) | `reason` (10–500) | the list (`live` = version, `hidden: false`); one platform audit row | 409 `not_reviewed`; 400 `validation_failed` `reason: reason_too_short` | super admin | A-07-04 |
| «إخفاء القائمة» (`hide`) | `POST /platform/clinical-lists/:key/hide` (new) | `reason` (10–500) | the list (`hidden: true`); doctors see free text at their next read | 400 `reason_too_short` | super admin | A-07-04 |
| Loading, error | | | Skeleton; EmptyState with retry | | | A-07-04 |

## Realtime (clinical)
| What | Route | Fields | Owner |
|---|---|---|---|
| A visit changed (another device, vitals from the assistant, a service removed by reception) | Centrifugo `clinical:<tenant>:<visitId>` (new), token from `GET /realtime/token` with `visitIds[]` the member may read | `{ kind: "clinical.visit", visitId, version }` | A-07-02 |
| The unsigned count | A-05's `queue:<tenant>:<branch>` | `{ kind: "clinical.unsigned", memberId }` → refetch `GET /queue/mine` | A-07-07 |
| An attachment added to an open chart | `clinical:<tenant>:<visitId>` or the chart's channel `clinical-chart:<tenant>:<patientId>` (new) | `{ kind: "clinical.attachment", patientId }` | A-07-09 |
No name, file number, clinical text or file name in any signal; a client refetches what it may read.

## Existing API met by these screens (analysis 2)
1. **A-05's queue moves open the visit** (`POST /queue/entries/:appointmentId/move` to the room and `POST /queue/:queueId/next`): the visit opens in the same transaction (criterion 2). `QueueEntry` gains `visit` (null, or `id`, `state`, `hasVitals`) for the queue card's «العلامات الحيوية» and «فتح الزيارة»; absent without `clinical.notes.view` or `clinical.intake.write` (A-07-02, A-07-03). «التالي» never signs (gap 1). `GET /queue/mine` gains `unsignedCount` (A-07-07).
2. **A-04's booking** gains `followUpOfVisitId` on `POST /appointments` (A-07-06); the booking screen is reused with the prefill, not copied.
3. **A-06's invoices**: the visit writes lines through A-06's invoice service, not a second path. `InvoiceLine.source` gains `visit` and `addedByMemberId`, so reception sees «أضافه الطبيب» and only the doctor's own lines are removable from the visit (A-07-06). Prices stay behind `billing.view`.
4. **A-06's expense** (`POST /billing/sessions/:id/expenses`) gains `photoFileId`, the movement gains `photo`, and two routes serve it (A-07-09); OD-196's deferral ends with A-07-08's storage.
5. **A-03's merge** (`POST /patients/:keepId/merge`) moves visits, history, problems and attachments to the kept chart (phrases are the doctor's and do not move); history and problems are combined once (an identical item is kept once with both sources); the merge preview (`GET /patients/:id/merge-preview`) gains `clinicalCounts` (A-07-05).
6. **A-03's chart reads audit** (`GET /patients/:id/reads`) lists `clinical.visit_viewed`, `clinical.chart_viewed` and `clinical.attachment_opened` rows with the member and time only (A-07-02).
7. **`GET /auth/session`** gains the four new `clinical.*` keys; the owner's clinical toggle (OD-106) and the sensitive keys go through A-01b's team permissions (A-07-02).
8. **Settings**: `clinical.unsigned_after_hours` lives in the settings cascade (A-02), read and written only through `/clinical/settings`, so the generic `/clinic/settings` stays for its own keys (as billing did).
9. **Super admin routes** follow `/platform/...` (A-02) and the platform audit; no tenant context is set on them.
10. **A-01's sign-out** is unchanged on the server; the warning is client-only (A-07-15).
