# A-08 screen-to-API contract

Status: Final for A-08-02 to A-08-08. Drawn in [A-08-01](../../slices/A-08-01-design-and-screen-contract.md) and approved by the owner, checkpoints 1 to 3 (2026-12-23) · Date: 2026-12-23 · Owner: product owner
Companion of [spec A-08](A-08-prescriptions-reports-printing.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-07's contract](A-07-screen-contract.md) hold unchanged: one row per screen and state, privacy (no clinical text, name or file number in a URL, signal, log, error or audit data; searches in a POST body), decimals as strings, instants and calendar dates, stale writes with `expectVersion`, `commandId`, keys not Arabic text, `allowed`, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404 for a hidden chart, 5xx) which are not repeated here. What A-08 adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-08-01 slice file; "criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row, A-08-02 to A-08-05. A UI slice is named only for client behaviour.
- **Printing is a request, not a proof.** The server records that a print was asked for and answers original or copy; whether paper came out is known only by asking (gap 6). Nothing in the API is called "printed" beyond that.
- **Document numbers** (`2026-000123`) are data and are always isolated left-to-right on screen and paper.
- **Online only:** issue, cancel, replace, print, reports, templates, bundles, clinic drugs, branding, «طباعتي», «أوراق اليوم». **Offline capable** on a visit already open: prescription lines from favourites, recent and free text (A-08-08).
- **`allowed` keys new in A-08:** `write_prescription` (on the visit), `edit_prescription`, `issue_prescription`, `discard_prescription`, `save_template`, `edit_report`, `issue_report`, `discard_report`, `print_document`, `cancel_document`, `replace_document`, `copy_lines`, `edit_drug`, `archive_drug`, `edit_bundle`, `share_bundle`.
- **`permissions[]`** in `GET /auth/session` gains `clinical.documents.print`. The team screen's existing list of rights shows it as one more row, «طباعة الوصفات والتقارير» (off for receptionists, OD-261); no new drawing.

### Shared shapes
- **`Drug`**: `source` (`platform`, `clinic`), `id`, `nameLatin`, `nameAr`, `strength`, `form`, `route`, `group` (null or key), `tradeNames[]`, `special` («يحتاج وصفة خاصة»), `state` (`active`, `archived`, `withdrawn`).
- **`Dose`**: `amount` (decimal string), `unit`, `frequency` (`perDay` 1–6, `everyHours` or `once`), `asNeeded` (added to a frequency; gap 2), `timing` (`before`, `with`, `after`, `bedtime`, `none`), `duration` (`unit` `day`/`week`/`month`/`ongoing`, `count`). Any field may be null in a draft (gap 5).
- **`Line`**: `id`, `drug` (`Drug` or null), `freeText` (null, or `name`, `instruction`), `dose` (`Dose`, null for free text), `quantity` (null for free text, or `value`, `computed`; a computed `value` is null when it cannot be counted; improvement 4), `note`, `instruction` (composed by the shared function), `safety`, `duplicate` (criterion 16), `position` (gap 4).
- **`Safety`**: `state` (`clear`, `match`, `related`, `unchecked`), `cause` (for `unchecked`: `free_text`, `no_group`, `unknown_agent`, `list_hidden`, `allergy_not_recorded`), `allergies[]` (`historyItemId`, `revision`, `agent`, `reaction`, `severity`), `acknowledgement` (null, or `reason`, `at`).
- **`SafetySummary`** (improvement 1): `compared` (line ids), `unchecked` (line ids with cause), `agentsUnknown[]`, `allergyState` (`recorded`, `none_known`, `not_recorded`; gap 3), `namesOnly` (a list is hidden).
- **`Prescription`** (draft): `id`, `visitId`, `version`, `lines[]`, `advice`, `safety` (`SafetySummary`), `replaces` (null, or `documentId`, `number`), `updatedAt`, `allowed[]`.
- **`DocumentHead`**: `id`, `kind` (`prescription`, `sick_leave`, `medical_report`, `referral`), `number`, `state` (`issued`, `cancelled`), `issuedAt`, `doctor` (`memberId`, `name`, `active`), `cancelled` (null, or `at`, `reasonKey`, `note`), `replaces`, `replacedBy` (each null, or `id`, `number`; gap 11), `storedCopy` (`pending`, `ready`), `printed` (null, or `firstAt`, `count`), `allowed[]`.
- **`Frozen`** (what a document prints, never read again from today's settings): `clinic` (names, second line, footer, address, phones, logo file id), `doctor` (title and name, specialty, licence with its `kind`), `patient` (name, age with `estimated`, sex, `fileNumber`), `content` (lines and advice; empty on a report), `report` (null on a prescription, or `template`, `answers[]`, `visitDay`, `ownVisit`, `leave`), `diagnosis` (null unless ticked), `customFields[]` (reports only), `signing` (`image`, `hand`), `layoutVersion`, `template` (`url|version`).
- **`PageData`**: `Frozen` with `mark` (`null`, `copy` with `printedAt`, `cancelled`), read by `@shifa/print-templates` in the browser and on the server alike.
- **`Layout`** per kind (criterion 29): `paper` (`a5`, `a4`; reports `a4` only), `header` (`system`, `preprinted`), `topMm` (20–60), `bottomMm` (0–40), `logo` (`right`, `centre`, `none`), `text` (`normal`, `large`), `fileNumber` (boolean).

## Drawings
"Shifa Screens · Clinic web", page "Proposals", below the A-07 rows: checkpoint 1 `A08Prescription`, `A08Issue`, `A08Sheets`; checkpoint 2 `A08Templates`, `A08ApplyBundle`, `A08Report`, `A08ReportSheets`, `A08Documents`; checkpoint 3 `A08Branding`, `A08MyPrint`, `A08ClinicDrugs`, `A08Today`, `A08Receipts`; screens with `…Tablet` and `…Phone`. "Shifa Screens · Admin web": `A08ClinicalLists`, `A08ClinicalListsPhone`.

## Contract: the prescription (checkpoint 1)

### «الوصفة» (`A08Prescription`; approved 2026-12-23)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Card in the visit, «وصفة» (gap 1) | `GET /clinical/visits/:id` (A-07) | | `prescriptions[]`, each `{ draft, document, drugs[], allowed[] }` with one of the first two null (`allowed`: of the draft, for one that replaces is written in a signed visit too; `drugs`: the names, of an issued one; `draft`: `id`, `lineCount`, `updatedAt`; `document`: `DocumentHead`); `write_prescription` in the visit's `allowed` | | `clinical.notes.view` | A-08-03 |
| Open a new draft (`empty`) | `POST /clinical/visits/:id/prescriptions` (new) | `commandId` | `Prescription` | 409 `visit_signed` → «افتح زيارة جديدة»; 403 `forbidden` (not the visit's doctor) | `clinical.notes.write`, own visit | A-08-03 |
| Read (every draft state) | `GET /clinical/prescriptions/:id` (new) | | `Prescription`, `alerts[]` (`AlertChip`, all allergies and pregnancy), `patient` (`PatientHead`), `lastWeight` (null, or `value`, `takenAt`) | 409 `document_issued` with `documentId` → the viewer (every route of the draft answers so once it is issued) | `clinical.notes.view` | A-08-03 |
| Start list: favourites, recent (`empty`) | `GET /clinical/drugs/start` (new) | | `favourites[]` (`Drug`, `dose`; improvement 2), `recent[]`, `listState` (`live` with `version`, `hidden`) | | `clinical.notes.write` | A-08-02 (+ A-08-03 `recent`) |
| Search (`search`, `noMatch`, `listHidden`) | `POST /clinical/drugs/search` (new) | `query`, `prescriptionId` | `items[]` (`Drug`, `favourite`, `safety` (null without `prescriptionId`, or `state`, `cause`; which allergy it is stands on the line once added; improvement 6)), `listState` | 429 `rate_limited` | `clinical.notes.write` | A-08-02 (+ A-08-03 `safety`) |
| Typing, adding, reordering, undo (`saving`, `saved`) | `PUT /clinical/prescriptions/:id` (new; at most 3 s after a change) | `commandId`, `deviceTime`, `expectVersion`, `lines[]` (in order), `advice`, optional `usedTemplateId` (a template just copied: counts one use) | `Prescription`; every save runs the check | 409 `stale` with the server's `Prescription` → both versions with their doses, the doctor picks, no line lost (criterion 8); 400 `validation_failed` `reason: too_many_lines`, `advice_too_long`, `not_countable`, `unknown_drug` | as opened | A-08-03 |
| Allergy warning, acknowledge (`allergy`, `acknowledged`; improvement 3) | `PUT /clinical/prescriptions/:id/lines/:lineId/acknowledgement` (new) | `expectVersion`, `reason` (1–200), `seen` (`state` and `allergies[]` as `historyItemId`, `revision`: the warning the reason was given for) | `line`, `version`, `updatedAt` (the reason is a change of the draft); one audit row | 409 `stale`, also when what was `seen` is not what the server finds now, and here and at a save when a clinic drug in the draft was changed since; 400 `reason_required`, `nothing_to_acknowledge` (the line meets no allergy now) | own | A-08-03 |
| «لم تُفحص تلقائيًا» (`unchecked`) and «الفحص التلقائي» | from `safety` | | | | | A-08-03 |
| Allergy not recorded (gap 3) | opens A-07's history dialog | | | | `clinical.intake.write` | A-07-05 (existing) |
| Copy from «آخر وصفة» | `GET /clinical/patients/:id/last-prescription` (new) | | `documentId`, `issuedAt`, `doctorName`, `lines[]` with today's drug `state` | 404 `not_found` → the button is hidden; a cancelled one is skipped, and one of a branch the member does not read | `clinical.notes.write` | A-08-03 |
| Copy from a template | `GET /me/prescription-templates` (below) | | `lines[]` | | own | A-08-03 |
| «احفظها قالبًا» | `POST /me/prescription-templates` (new) | `commandId`, `name`, `lines[]` | the template | 409 `limit_reached` (100); 409 `name_taken` | own | A-08-03 |
| Star a drug with its dose (improvement 2) | `PUT /me/favourite-drugs/:source/:drugId`, `DELETE …` (new) | `dose` | 204 | 409 `limit_reached` | own | A-08-02 |
| New clinic drug from «لا نتيجة» | `POST /clinical/clinic-drugs` (below) | | `Drug` | | `clinical.notes.write` | A-08-02 |
| Copy the follow-up advice (improvement 5) | client, from the visit's note | | | | | A-08-06 |
| Discard the draft | `DELETE /clinical/prescriptions/:id?expectVersion=` (new) | | 204 | 409 `stale`, `document_issued` | own | A-08-03 |
| Signing a visit with a draft (criterion 11) | `POST /clinical/visits/:id/sign` (A-07) | | | 409 `draft_prescription` with the drafts → «أصدرها أو احذفها» | own | A-08-03 |
| Offline (`offline`) | the device's visit draft store | | lines kept, issue disabled, check marked as done on the device | on reconnect as the save row | | A-08-08 |
| Changed on another device | signal `{ kind: "clinical.prescription", visitId, prescriptionId, version }` | | refetch; typed lines are not overwritten | | `clinical.notes.view` | A-08-03 |

### «إصدار الوصفة» (`A08Issue`; approved 2026-12-23)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open the dialog (`ready`, `noImage`, `unchecked`) | `POST /clinical/prescriptions/:id/preview` (new) | `signing`, `diagnosis` (boolean) | `PageData` without a number, `signing` (`default`, `imageAvailable`), `diagnoses[]`, `safety`, `incomplete[]` (line ids; gap 5) | 409 `document_issued`; 400 `no_signature_image` | own | A-08-03 (+ A-08-04 page data) |
| Issue (`issuing`, `issued`) | `POST /clinical/prescriptions/:id/issue` (new) | `commandId`, `expectVersion`, `signing`, `diagnosis`, `medicationLineIds[]` | `DocumentHead` | 409 `allergy_unacknowledged` with `lineIds[]` and allergies → back to those lines; 409 `stale`; 409 `visit_signed`; 400 `reason: incomplete_line` with `lineIds[]`, `no_signature_image`, `empty_prescription`, `unknown_line`, `history_full`; 409 `patient_archived` (medicines ticked on an archived chart); 409 `stale` also when one of the clinic's own drugs in it was changed since the draft was read; 429 `rate_limited`; an issued draft answers its document (criterion 37), and 409 `document_issued` when it was issued from another version than this one | own, online | A-08-03 |
| «إصدار وطباعة» | the issue row, then the print row | | | the print failing leaves the document issued: «صدرت ولم تُطبع» | | A-08-03, A-08-04 |
| Print | `POST /clinical/documents/:id/prints` (new) | `commandId` | `page` (`PageData` with its `mark`, criterion 25: `original`, `copy` with `printedAt`, `cancelled` with `cancelledAt`), `images` (`logo`, `signature`, `stamp`: small PNG data URLs or null), `printedAt` | 429 `rate_limited`; 403 without the key; 404 outside the chart they read and today's papers of the branch; 409 `command_id_taken` (also one's own command after ten minutes: ask with a new one); 503 when a picture cannot be read (nothing recorded) → «لم تُطبع» | `clinical.documents.print`; its doctor for their own | A-08-04 |
| «هل خرجت الورقة؟» (gap 6) | «لم تخرج»: the print row again | | an original within 10 minutes of the first by the same member | | | A-08-04 |
| Stored copy pending | `GET /clinical/documents/:id` | | `storedCopy` | | | A-08-04 |

## Contract: templates, bundles, reports and documents (checkpoint 2)

### «قوالبي وباقاتي» (`A08Templates`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Favourites | `GET /me/favourite-drugs` (new); the screen reads the `favourites` of `GET /clinical/drugs/start`, as the prescription does (A-08-07) | | `items[]` (`Drug`, `dose`; no count of use) | | own | A-08-02 |
| Templates, sorted by use (improvement 8) | `GET /me/prescription-templates` (new) | | `items[]` (`id`, `name`, `lines[]`, `useCount`, `lastUsedAt`, `version`), `limit`; withdrawn and archived drugs marked | | own | A-08-03 |
| Edit, delete | `PUT`, `DELETE /me/prescription-templates/:id` (new) | `expectVersion`; `name`, `lines[]` | the template; 204 | 409 `stale`, `name_taken` | own | A-08-03 |
| Bundles, mine and shared (`shared`) | `GET /clinical/bundles?scope=mine\|shared` (new) | | `items[]` (`id`, `name`, `owner` (`name`, `active`), `shared`, `parts` (`diagnoses[]`, `lines[]`, `advice`, `followUp`), `useCount`, `lastUsedAt`, `version`, `allowed[]`, `own`), `limit`; the most used first; each diagnosis and line has its `id` | 429 `rate_limited` (60 a minute) | `clinical.notes.write` | A-08-05 |
| New, edit, share, delete a bundle | `POST /clinical/bundles`, `PUT`, `DELETE /clinical/bundles/:id` (new) | `commandId` or `expectVersion`; `name`, `shared`, and `parts` or, when new, `fromVisitId` for «من هذه الزيارة» (one's own visit, signed too: its active diagnoses, its last prescription not cancelled with the advice, the follow-up booked at a usual interval; never the note) | the bundle; 204 | 409 `limit_reached`, `stale`, `name_taken` with `existingName`; 400 `reason: empty_bundle`, `too_many_lines`, `unknown_drug`, `unknown_diagnosis`, `not_lateral`; 403 `forbidden` (not its owner); 404 (not shared) | own | A-08-05 |
| Copy a shared bundle or a Shifa template | `POST /clinical/bundles/:id/copy`; `POST /me/prescription-templates` from the list. The screen opens the copy in the editor, as drawn, and saves it with `POST /clinical/bundles` and `parts`: `/copy` has no caller (A-08-07) | `commandId` | the copy, not shared; a name one has already gains « (2)» | 409 `limit_reached` | `clinical.notes.write` | A-08-05, A-08-03 |
| Shifa's templates (`listHidden`) | `GET /clinical/rx-templates` (new) | | `items[]`, `listState` | | `clinical.notes.write` | A-08-02 |

### Applying a bundle (`A08ApplyBundle`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Pick and review (`pick`, `ready`, `allergy`) | `POST /clinical/visits/:id/bundle-preview` (new) | `bundleId` | `bundleVersion`, `visitVersion`; per part: `diagnoses[]` with `already`, `lines[]` with `already` (the draft has the same drug) and `safety` (a match is unticked, a related drug is ticked with a warning; gap 8), `advice` (`text`, `already`, `fits`), `followUp` (`planned`, `replaces`: the one an earlier bundle proposed); `prescription` (the draft the lines join, or null), `linesLeft` | 409 `visit_signed`; 404 (not shared) | own draft visit | A-08-05 |
| Apply | `POST /clinical/visits/:id/bundles` (new) | `commandId`, `bundleId`, `bundleVersion`, `parts` (ids ticked, `advice`, `follow_up`), `expectVersion` (the visit's) | `VisitPlan`: `applicationId`, `version`, `updatedAt`, `plan` (the section), `diagnoses[]`, `prescription` (with its check) and `followUp` (`interval`, `date`: proposed, nothing is booked); the visit's `bundles[]` list what was applied and not undone | 409 `stale`, `visit_signed`, `bundle_changed`, `diagnosis_limit`; 400 `reason: section_too_long`, `too_many_lines`; all or nothing | own | A-08-05 |
| Undo (improvement 9) | `DELETE /clinical/visits/:id/bundles/:applicationId` (new) | | `VisitPlan`; asked again it answers the visit as it is | 409 `changed_since` → «عُدّلت بعد التطبيق، احذف ما تريد يدويًا»; 409 `visit_signed` | own | A-08-05 |

### Reports (`A08Report`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Start from the visit or the chart | `POST /clinical/patients/:id/reports` (new) | `commandId`, `kind`, `visitId` (optional), `replacesDocumentId` (optional) | `ReportDraft`: `id`, `kind`, `patientId`, `visit` (null, or `id`, `day`, `own`), `template`, `answers[]` (`linkId`, `text`), `prefill` (visit sections, diagnoses, medications, allergies, and the three as text), `customFields[]`, `leave` (null, or `from`, `to`, `days`, `firstDayAfter`; improvement 10), `overlaps[]` (issued leaves: `documentId`, `number`, `doctorName`, `from`, `to`; improvement 11), `warnings[]` (`starts_before_issue`, `allergy_omitted` with `agents[]`), `missing[]` (fields still needed), `replaces`, `version`, `updatedAt`, `allowed[]`. Starting again goes on with one's open draft of that kind there | 404 `not_found`; 409 `patient_archived`, `patient_merged`; 409 `document_issued` with `documentId` (replaced already); 400 `reason: replace_not_allowed` | `clinical.notes.write` | A-08-05 |
| Read, save | `GET`, `PUT /clinical/reports/:id` (new) | `expectVersion`, `answers[]` (all of them) | read: `report` (`ReportDraft`), `patient` (`PatientHead`), `alerts[]`, `page` (`PageData` without a number, with `report`), `images`, `signing` (`default`, `imageAvailable`); save: `ReportDraft` | 409 `stale` with the server's `reportDraft`; 409 `document_issued` with `documentId`; 400 `validation_failed` (`reason: days_range`, `day_range`, `unknown_link_id`, `section_too_long`); 404 also another doctor's | own | A-08-05 |
| Recent addressees (improvement 12) | `GET /me/report-addressees?kind=` (new) | | `items[]` (≤ 10, the doctor's own) | | own | A-08-05 |
| Suggested wording | `GET /clinical/report-wording?kind=` (new) | | `items[]`, `listState` | | `clinical.notes.write` | A-08-02 |
| Live preview | client, `@shifa/print-templates` | | | | | A-08-07 |
| Issue (`issued`) | `POST /clinical/reports/:id/issue` (new) | `commandId`, `expectVersion`, `signing`, `seen` (with a referral: the chart's `state` of allergies and each one's `historyItemId` and `revision`, as `prefill` had them on the screen; A-08-07) | `DocumentHead` | 400 `reason: missing_required` with fields (`details[].path` is `answers.<linkId>`; gap 9), `no_signature_image`; 409 `stale` with `reportDraft`, of the same version when the chart's allergies are not those `seen` → the letter shows the new one and issues once it is read (A-08-07); an issued draft answers its document, and 409 `document_issued` when it was issued from another version than this one (A-08-07) | own, online | A-08-05 |
| Discard | `DELETE /clinical/reports/:id?expectVersion=` (new) | | 204 | 409 `stale` | own | A-08-05 |

### Documents in the chart (`A08Documents`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Timeline rows and filter | `GET /clinical/patients/:id/timeline` (A-07) | `type` gains `prescriptions`, `reports` | `items[]` gain `kind: document` with `document` (`DocumentHead`, null for the others) and `drugs[]` (their names, of a prescription); `doctors[]` count documents too | | `clinical.notes.view` | A-08-04 |
| Medications card link (`meds`) | the chart summary (A-07) | | a medication gains `documentId` | | `clinical.notes.view` | A-08-04 |
| Viewer (`rx`, `leave`, `cancelled`, `departed`, `merged`, `pdfPending`) | `GET /clinical/documents/:id` (new) | | `DocumentHead`, `PageData`, `timeZone`, `images` (null while the files cannot be read; the signature and stamp small, for a screen; neither in support), `prints[]` (`at`, `byName`, `copy`), `medicationsAdded[]` (the names of those that would end with it: still active, and no other issued document's too); one audit row per open | 404 `not_found` | `clinical.notes.view` | A-08-04 (+ A-08-03) |
| Stored file | `GET /clinical/documents/:id/file` (new) | | the PDF, `no-store`, a file name of kind and number only; a cancelled document's is made then, with «ملغاة» | 409 `copy_pending`; 429 `rate_limited`; 503 while the files or the PDF service is down; 403 in support | `clinical.notes.view` and `clinical.documents.print` | A-08-04 |
| Reprint | the print row above | | | | `clinical.documents.print` | A-08-04 |
| Cancel (gap 10) | `POST /clinical/documents/:id/cancel` (new) | `commandId`, `reasonKey` (`wrong_content`, `wrong_dates`, `wrong_patient`, `other`), `note` (required with `other`), `endMedications`, `replace` | `{ document, draftId }` (`draftId` null without a replacement) | 409 `already_cancelled`, `patient_archived` (with `endMedications` on an archived chart); 400 `missing_note`; 403 `forbidden` (another doctor, a departed doctor's document) | its doctor | A-08-03 |
| Cancel and replace | the cancel row with `replace: true` | | the same, `draftId` a prescription or report draft naming it; a signed visit takes this draft alone | 400 `reason: replace_not_allowed` with `wrong_patient` (gap 11) | its doctor | A-08-03, A-08-05 |
| Copy its lines (improvement 13) | `GET /clinical/documents/:id`, then the draft's save | | | 409 `visit_signed` | `clinical.notes.write` | A-08-03 |

## Contract: settings, reception and super admin (checkpoint 3)

### «هوية العيادة والطباعة» (`A08Branding`, `A08Receipts`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Read (`first`, `ready`, tabs) | `GET /clinic/print-settings` (new) | | `branding` (`printedName`, `secondLine`, `footer`, `showAddress`, `showPhones`, `logo` (null, or `fileId`, `width`, `height`)), `layouts` (`Layout` for `prescription`, `report`), `branches[]` (`id`, `name`, `secondLine`, `footer`: null inherits; gap 13), `version`; before any save the clinic's name and the default layout (gap 12) | | `clinic.settings.manage` | A-08-02 |
| Upload the logo (`uploading`, `badLogo`) | A-07-08's upload protocol, purpose `logo` | the file | `fileId`; re-encoded by the server | 400 `file_too_large` (2 MB, `maxBytes`), `unsupported_type` (SVG and PDF too), `file_unreadable` | as above | A-08-02 |
| The saved logo's picture | `GET /clinic/print-settings/logo` (new) | | `image/png`, `no-store` | 404 none | as above | A-08-02 |
| Save (`dirty`, `saved`, `stale`) | `PUT /clinic/print-settings` (new) | `expectVersion`, the whole object | as read; a new layout version, used by documents issued from now | 409 `stale` with the fresh object as `printSettings`, `stale` (`updatedAt`, `updatedByName`) and `changedFields[]` (`branding.footer`, `layouts.report.topMm`, `branches.<id>.footer`) → both values side by side, «أبقِ تعديلي» or «خذ تعديله»; 400 `reason: top_range`, `bottom_range`, `unknown_branch`; 404 `file_not_found` (send the logo again) | as above, online | A-08-02 |
| Live sample, black and white (improvement 15) | client, `@shifa/print-templates` with synthetic data | | | | | A-08-08 |
| «طباعة تجريبية», the measuring sheet (improvement 14) | client; prints what the screen shows, saved or not; no record, no number | | | | | A-08-04 (sheet), A-08-08 |
| The logo on invoices and receipts | A-06's print answers | | gain `branding` (`printedName`, `logo`: a PNG data URL, null without one or while it cannot be read; the receipt prints anyway); a receipt made offline has the name alone | | A-06's | A-08-04 |

### «طباعتي» (`A08MyPrint`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Read | `GET /me/print-profile` (new) | | `name` (from the team record, read-only; gap 20), `title` (`dr`, `prof_dr`), `specialty`, `licenceKind` (`licence`, `syndicate`: the printed label), `licence`, `signature`, `stamp` (each null, or `fileId` and `clean`), `defaultSigning` (`hand`, `image`), `version` | | own, `clinical.notes.write` | A-08-02 |
| Save | `PUT /me/print-profile` (new) | `expectVersion`, texts, `defaultSigning`, `signature` and `stamp` when they change (`fileId`, `clean`: cropped without the paper's colour, or as sent) | as read; audited by id and version | 409 `stale`; 400 `reason: no_signature_image`; 404 `file_not_found` | own | A-08-02 |
| Upload a signature or stamp (`uploading`, `cleaned`, `faint`, `bad`; improvement 16) | the upload protocol, purposes `signature`, `stamp` | the file | `fileId`, `previews` (`original` and `cleaned` as data URLs, `contrast` (`ok`, `faint`)); the choice between them goes with the save | as the logo's | own | A-08-02 |
| Its image | `GET /me/print-profile/images/:kind` (new) | | the image, `no-store` | 404 for anyone else, the owner and support included | own | A-08-02 |
| Remove (`removeAsk`; gap 14) | `DELETE /me/print-profile/images/:kind` (new) | `expectVersion` | at once, with no separate save: the profile; `defaultSigning` back to `hand` when the signature goes; issued documents keep theirs | 409 `stale` | own | A-08-02 |

### «أدوية العيادة» (`A08ClinicDrugs`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List, archived, search (gap 15) | `POST /clinical/clinic-drugs/search` (new) | `query`, `state` (`active`, `archived`), `cursor` | `items[]` (`Drug`, `addedByName`, `useCount`, `version`, `allowed[]`), counts, `next` | | `clinical.setup.manage` or `clinical.notes.write` | A-08-02 |
| Same drug in Shifa's list (`similar`; improvement 17) | `POST /clinical/drugs/search` | | platform items of the same name | | as above | A-08-02 |
| Add (`duplicate`) | `POST /clinical/clinic-drugs` (new) | `commandId`, `name`, `strength`, `form`, `tradeName`, `group` | `Drug` | 409 `duplicate_drug` with the existing `id` and `state` → said under the name; an archived one offers «أعده من الأرشيف» | as above | A-08-02 |
| Edit, archive, restore | `PATCH /clinical/clinic-drugs/:id` (new) | `expectVersion`, the fields or `state` | `Drug`; issued documents keep the old text | 409 `stale`, `duplicate_drug`; 403 `forbidden` (a doctor who did not add it) | the owner, or the doctor who added it | A-08-02 |

### «أوراق اليوم» (`A08Today`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List, filters, search, empty (gap 17) | `POST /clinical/documents/today` (new) | `query` (name or file number), `doctorId`, `state` (`waiting`, `printed`, `cancelled`) | `items[]` (`id`, `kind`, `number`, `patient` (`displayName`, `fileNumber`), `doctorName`, `issuedAt`, `printed`, `cancelledAt`, `cancelledAfterPrint`, `recoveredAt`; those to take back first, then newest first; at most 1,000), `counts` (`all`, `waiting`, `printed`, `cancelled`; of the query and doctor, whatever the state), `doctors[]`, `timeZone`; nothing of the content | 403 `forbidden` (also without an active branch, and in support) → «دون صلاحية»; 429 `rate_limited`; a doctor under «مرضاي فقط» gets their own patients' papers | `clinical.documents.print`, the active branch, today; and papers of earlier days cancelled after they were printed, not back, in the 30 days since the cancel (criterion 56) | A-08-04 |
| Print one | the print row | | `PageData`; one audit row | | `clinical.documents.print` | A-08-04 |
| Print a patient's papers together (improvement 18) | the print row, once per document | | one browser print of all pages | a document cancelled meanwhile prints with its mark | as above | A-08-04, A-08-08 |
| «استُردّت» (improvement 20) | `POST /clinical/documents/:id/recovered` (new) | `commandId` | the row, `recoveredAt`; one audit row | 409 `not_cancelled` (never printed, too), `command_id_taken` | as above | A-08-04 |
| Cancelled after printing (gap 16) | signal `{ kind: "clinical.documents", branchId }` → refetch | | `cancelledAfterPrint` → «استرد الورقة» | | as above | A-08-04 |
| «ورقة وصفة فارغة» (`blank`) | `GET /clinical/blank-sheet?doctorId=` (new) | | `clinic`, `doctor`, `layout`, `logo`; no signature, stamp or number | 404 a doctor who is not active in the branch; 403 in support, and for another doctor's sheet without the print key; 429 `rate_limited` | `clinical.documents.print` or `clinical.notes.write` | A-08-04 |

### Admin web «القوائم السريرية» (`A08ClinicalLists`)
A-07's seven rows serve the three new lists (`drugs`, `rx_templates`, `report_wording`). What changes:

| Screen · state | Route | Change | Errors and statuses → screen behaviour | Owner |
|---|---|---|---|---|
| Record a review | `POST /platform/clinical-lists/:key/versions/:version/review` | gains `reviewerRole` (`pharmacist`, `doctor`; gap 18), shown with the name | 400 `reason: reviewer_role_required` for the three new lists | A-08-02 |
| Enable templates before drugs (`blocked`) | `POST …/enable` | | 409 `needs_drug_list` → «فعّل قائمة الأدوية أولًا» | A-08-02 |
| Hide the drugs while templates are live (gap 19) | `POST …/hide` | hides `rx_templates` too; the answer names both lists | | A-08-02 |
| Browse with search, group and the special mark (improvement 19) | `POST …/items/search` (new; the A-07 list by page stays) | `query`, `group`, `special`, `cursor` | | A-08-02 |
| Changes between versions | `GET …/diff` | gains `regrouped[]` | | A-08-02 |

## Existing API met by these screens
1. **A-07's `browse`** answers by page only and has no search; 400 drugs need one, so the search row above is added (A-08-02).
2. **A-07's sign** answers a new 409, `draft_prescription`; the visit screen of A-07-11 must show it (A-08-03 adds the answer, A-08-06 the question).
3. **A-07's «الأدوية الحالية»** holds name and dose only; it gains the catalogue or clinic drug id and the document (A-08-03).
4. **A-03's merge** moves documents and drafts; the preview's `clinicalCounts` gains `documents` (A-08-03).
5. **A-06's prints** take the clinic's name from settings; with A-08-04 they take `branding`. At 58 mm a long value overlaps its label in the approved drawing; it now goes to its own line, and A-08-04 built it so.

## Verification
Each API slice proves its rows by contract tests (every field, every status), as in A-07. The UI slices check the built API against this file before they code, and list differences in their slice file.
