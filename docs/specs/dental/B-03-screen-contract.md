# B-03 screen-to-API contract

Status: Draft (drawings approved in part, 2026-12-30; the last group waits for the owner) · Date: 2026-12-31 · Owner: product owner
Companion of [B-03a](B-03a-safety-and-examination.md), [B-03b](B-03b-root-canal.md) and [B-03c](B-03c-surgery-and-handouts.md). Drawn in [B-03-01](../../slices/B-03-01-design-and-screen-contract.md). A row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-07's contract](../clinical/A-07-screen-contract.md) and of [B-02's](B-02-screen-contract.md) hold: one row per screen and state, keys not Arabic text, server time, `commandId` on every write, `expectVersion` on every write that changes something kept, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 409 `command_id_taken`, 5xx), which are not repeated. What B-03 adds:
- "a n", "b n" and "c n" are criteria of B-03a, B-03b and B-03c. **Owner** is the API slice that delivers and tests the row; the slice that draws it stands under each heading. "client" is behaviour without a route.
- **The rules live in one pure package** (`packages/dental-care`): the standing of the answers, the list the page before an operation shows, the words of an INR, the result of the jaw joint and of the wear, the state of a canal treatment, the newest value of a canal. Screen and server call the same functions; the server's answer wins. What stands on a tooth stays `packages/dental-chart`'s.
- **Entitlement off** (`pack.dental`): every read and print works; every write answers 403 `feature_unavailable`.
- **A signed visit** refuses every write to it: 409 `visit_signed`. The addendum, cancelling, printing and releasing go on as A-07, A-08 and A-11b have them.
- **`asks: 2`** is a field beside `ask` on every request that has `ask`: this client can show one question for everything, and gets `needs_answers`. Without it `needs_charge` and `needs_consent_answer` answer as today.
- **No tooth, canal, answer, risk, finding, complication or handout name** in a URL, a log, a signal, a push, a file name or an audit row. A tooth travels in a body.
- **Not said is a value.** A question not asked, a place not looked at, a test not done and an empty field are `null` in every answer and are never sent, counted or printed as "no", "healthy" or "no response".

### Shared shapes
- **`Risk`**: `anticoagulant`, `antiplatelet`, `bone_drug`, `endocarditis`, `bleeding`, `immunity`, `jaw_radiation`.
- **`HistoryItem`** (A-07) gains `risk` (`Risk` or null) and `past` (a medicine no longer taken that still counts; false for every other). `anticoagulant` stays and equals `risk` `anticoagulant`, until no client reads it (expand and contract). The requests that add and change an item, and `HistoryRevision`, gain `risk` and `past`, both optional: absent changes nothing, and `anticoagulant` false clears that one risk alone, for the present editor sends it with every medicine. **`AlertChip`** gains `risk` (or null); a new risk is sent with the `kind` `flagged` and the severity `warning`, because a client of before the release cannot draw a kind it does not know. `CurrentMedication` never holds a `past` one; the file's card, «من الملف», the prescription and the referral get it in a list of its own, `pastMedications[]`.
- **`SafetyBy`**: `who` (`patient`, `guardian`), `name`, `relation`; both null for `patient`.
- **`SafetySheet`**: `list` (null: hidden; or `version`, `groups[]` of `questions[]`: `key`, `text`, `help`, `type`, `asks[]` (what a yes asks: `key`, `kind`, `options[]`, `required`), `eachVisit`), `answers[]` (`key`, `say` `yes`, `no`, `unknown`, `details`, `on`, `byName`, `listVersion`, `today`, `historyItemId`, `differs`: the items of the file that say otherwise), `inr` (`InrReading` or null), `days[]` (the earlier days with answers, and by whom), `reported[]` (items the patient wrote in the app and no doctor confirmed, each with its `key`), `prescribed[]` (medicines of the clinic since the last answers), `standing`, `left`, `last` (`on`, `byName`, `by`), `needsAll` (12 months, 18 years, a merge with two answers), `version`, `mayWrite`, `mayConfirm` (a doctor).
- **`SafetyStanding`**: `hidden`, `never`, `part` (with `left`), `old`, `known` (whole, of another day), `today` (every answer given or confirmed in this visit), `offline`.
- **`FileNow`** (a 8, 11): `items[]` in the order shown: a severe allergy, those with a risk, the rest; each with `kind`, `words`, `detail`, `risk`, `advice` (`text`, `source`; null without a reviewed sentence for this kind of work), `source` (`clinic`, `app`, `prescribed`), `historyItemId`. `clear`: true only when «لا مخاطر معروفة» may be said.
- **`InrReading`**: `value` (one decimal), `measuredOn`, `takenAt` or null, `hoursAtMost`, `says` (`none`, `old`, `stable_only`, `fresh`, `high`), `byName`, `visitId`.
- **`Examination`**: `id`, `version`, `visitId`, `on`, `byName`, `offline` (its real day, or null), `places[]` (`place`, `look` `well` or `finding`; one that is absent was not looked at), `findings[]` (`Finding`), `bite` (`right`, `left`, `overbite`, `overjet`, `cross[]`, `open`, `grinding`), `joint` (`pain`, `opening_pain`, `locking`, `openingMm`, `sounds[]`, `deviation`, `muscles[]`, `result` `needs_assessment`, `no_signs` or null, `narrow`), `wear` (`sextants` with 0 to 3, `no_teeth` or null; `sum`, `level` and `withoutTeeth`, null until all six are said; the whole null in a milk dentition), `allowed[]`.
- **`Finding`**: `id`, `place`, `side`, `text` (≤ 300), `sizeMm`, `photoIds[]`, `again` (null: not said; `none`; or a day), `of` (the finding it follows), `state` (`open`, `answered` with the examination that answered it).
- **`ToothTest`**: `id`, `version`, `visitId`, `on`, `byName`, `tooth`, `comparedWith` (the tooth it stands beside, or null), `cold`, `heat`, `electric` (`value` or `no_response`), `percussion`, `palpation`, `biting`, `sinus`.
- **`CanalTreatment`**: `id`, `version`, `tooth`, `recordId`, `state` (`open`, `finished`, `stopped`, `unfinished`, `waits_for_extraction`, `over`, `mistake`: b 5, computed), `begunOn`, `begunByName`, `planItemId` (without a price), `canals[]` (`Canal`), `sessions[]` (`CanalSession`), `consent` (`ConsentStanding` or `signed`, its day; `changed`: must be answered before going on), `clashes[]` (canal, field, both values with their authors), `waitsSince` (30 days without a session; null otherwise), `stop` (`reason`, `leftWith`, `byName`, `on`), `offline`, `allowed[]` (`write`, `finish`, `stop`, `go_on`, `mistake`, `put_in_plan`).
- **`Canal`**: `id`, `name` (a key such as `mb2`, or typed), `takenOff` (reason or null), `values` (for each field its values, newest first: `value`, `on`, `byName`, `visitId`, `corrects` (a reason) or null). Fields: `state` (`found`, `not_found`, `prepared`, `medicated`, `filled`), `working`, `estimated`, `apex`, `xray` (mm, one decimal, strings), `reference`, `file`, `taper`, `medicament`, `technique`, `sealer`.
- **`CanalSession`**: `visitId`, `on`, `byName`, `wrong` (its reason, or null), `anaesthesia`, `dam`, `irrigants[]`, `system`, `temporary`, `next`, `images[]` (attachment, `before`, `length`, `cone`, `after`), `visitCancelled`.
- **`OperationNote`**: `id`, `version`, `visitId`, `on`, `byName`, `kind` (`extraction`, `other`), `teeth[]` (`recordId`, `tooth`, `way` `simple`, `surgical`, `flap`, `bone`, `sectioned`, `out` `whole`, `piece_left`, `not_taken`, `pieceRecordId`, `removed`: «تم اليوم» of the chart), `other` (`serviceId` or null, `name`, `tooth` or `area`, `done`), `anaesthesia` (`kinds[]`, `agent`, `cartridges`), `stitches` (`count`, `dissolving`, `outOn`, `takenOutOn`), `bleeding[]`, `bleedingStopped`, `complications[]`, `words`, `closed` (opened by mistake: its reason), `points[]` (`tooth_not_removed`, `removal_undone`, `piece_not_on_chart`, `way_differs` with both names), `allowed[]`.
- **`HandoutText`**: `kind`, `source` (`clinic`, `shifa`), `version`, `title`, `parts` (`normal`, `do`, `avoid`, `call`, `urgent`: lines; an empty one is null), `medicines` (Shifa's fixed sentence that no medicine of another doctor is stopped; null in a clinic's own text).
- **`GivenHandout`**: `documentId`, `number`, `title`, `on`, `byName`, `forChild`, `line`, `printed` (yes or no), `app` (`Release` of A-11b, or `none`, `waits_for_account`), `cancelled` (reason, day), `allowed[]`.

## Drawings
The prototype `spikes/s8-charts/prototype` (`vite build --mode care`, one file; a state opens at `#case=<its name>`). Names in brackets below are its states.

## Contract

### «أسئلة السلامة»
Drawn by B-03-04.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| First time, some answered, a yes opened, a child, hidden list, signed (`asks`, `asks-woman`, `asks-child`, `asks-hidden`, `asks-read`) | `GET /clinical/patients/:id/safety` (new) | `visitId` (absent: from the file, read only), `day` (the answers of an earlier day, read only) | `SafetySheet` | 404 outside «مرضاي فقط» | `clinical.notes.view` | B-03-02 |
| An answer, and what a yes asks | `PUT /clinical/visits/:id/safety` (new) | `commandId`, `expectVersion`, `listVersion`, `by` (`SafetyBy`), `answers[]` (`key`, `say` or null to take back today's, `details`) | `SafetySheet`, `alerts` (`AlertChip[]`). A yes makes or confirms the history item in the same transaction; taking it back in the visit takes back what it made | 409 `stale` with the sheet; 400 `detail_needed`, `future_date`, `guardian_needed` (under 18 without a name and a relation); 409 `list_hidden`, `list_changed` | `clinical.intake.write` with `clinical.notes.view`, `pack.dental` | B-03-02 |
| «هل تغيّر شيء؟» → «لا تغيير» (`asks-again`, `asks-again-woman`) | `POST /clinical/visits/:id/safety/unchanged` (new) | `commandId`, `expectVersion`, `by` | `SafetySheet`, all but what is asked at each visit confirmed today | 409 `new_medicine` (prescribed here after a "no": it is asked first), `answers_old`, `answers_missing`, `stale` | as above | B-03-02 |
| The INR under warfarin, here and on the page before an operation | `POST /clinical/visits/:id/inr` (new) | `commandId`, `value`, `measuredOn`, `takenAt` or null | `InrReading`, a reading of the visit beside the medicine | 400 `range` (0.5–20), `future_date`; 409 `no_medicine` | `clinical.intake.write` | B-03-02 |
| Disagrees with the file | the reads and writes above; `POST /clinical/history/:id/end` (A-07) | | `differs`; both stand until a doctor ends the item or the answer is corrected | | ending: as A-07 | B-03-02 |
| What the patient wrote in the app, all confirmed at once | `POST /clinical/patients/:id/history/confirm-reported` (new) | `commandId`, `items[]` (`id`, `expectVersion`) | the items; `SafetySheet` | 409 `stale` with the ids, nothing confirmed | a doctor, as `POST /clinical/history/:id/confirm` | B-03-02 |
| Offline (`asks-offline`) | client | | the last sheet read, for reading; answers need the network | | | B-03-04 |
| On the file: when they were answered; the chips | `GET /clinical/patients/:id/summary`, `…/alerts` (A-07) | | gains `safety` (`standing`, `last`), only with `pack.dental` or answers kept | | as A-07 | B-03-02 |

### Before an operation
Drawn by B-03-08. One page for an extraction, an implant, a surgery and a canal.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The page (`before-*`, `canal-before`, `surgery-before`, `surgery-before-two`, `root-before`) | `POST /clinical/visits/:id/operation-check` (new; reads, writes nothing) | `work` (`extraction`, `implant`, `surgery`, `canal`), `recordIds[]` (what was pressed), `other` (`serviceId` or words, `tooth` or `area`) | `standing`, `last`, `left`, `file` (`FileNow`), `pregnancy` (null: not asked of this patient; or `asked` today and its answer), `inr` (`InrReading`; null without warfarin or for a canal), `teeth[]` (`recordId`, `tooth`, `reason`, `lastXray` with its day or null, `consent` with its day, `chosen`), every other planned extraction with `chosen` false; the tooth of `other`, or of a canal without a record, has a row with `recordId` null; `consent` (kind, standing, day) of work that stands on no record | 409 `record_changed` → the chart again | the visit's dentist | B-03-05 |
| «لا تغيير», an answer, pregnancy, an INR, from the page | the routes of the section above | | | | | B-03-02 |
| Going on without the questions, without consent, and the charge: **one question** | the write that begins or marks the work (below), with `ask` | gains `safetyAnswer` (`went_on`), `teethConfirmed` (`recordIds[]`) beside `consentAnswer` and `charges` | refused once as `needs_answers` with all that is missing: `safety` (`standing`, `left`), `consent`, `treatments`, `teeth`. What was answered when a canal or an operation began counts in that visit for the `mark_done` of its records: then only the charge may be asked | | the visit's dentist | B-03-05 |
| Kept with who and when | the same write | | the record keeps `safety` (`standing`, `went_on`), the consent as today | | | B-03-05 |
| Hidden list, offline (`before-hidden`, `before-offline`) | client, from the last sheet and file read | | says so; refuses and asks nothing; without `ask` the server refuses nothing | | | B-03-08 |

### «فحص كامل», jaw joint, tooth wear
Drawn by B-03-06.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Empty, in work, beside the last one, waiting findings, signed, read only (`exam-*`) | `GET /clinical/patients/:id/examinations` (new) | `visitId` | `today[]` (`Examination`: the visit's own, and one taken in from offline), `last` (the newest signed before it), `open[]` (`Finding`, with how many days), `milk`, `adult`, `mayWrite` | | `clinical.notes.view` | B-03-03 |
| A place, a finding, the bite, the joint, the wear, «الباقي سليم» | `PUT /clinical/visits/:id/examinations/:examinationId` (new; the id is the client's) | `commandId`, `expectVersion` (0: new), `deviceTime`, `places[]`, `findings[]`, `bite`, `joint`, `wear`: only the sections that changed, each whole | `Examination`, the visit's `version` | 409 `stale` with the other's version; 400 `unknown_place`, `range` (size 0.1–200, opening 0–90, overbite and overjet −20 to 20), `again_in_past`; 409 `no_wear_in_milk`; an empty section is a value of its own, never an error | the visit's dentist, or `dental.chart.assist` in their draft; `pack.dental` | B-03-03 |
| A finding that waits: «زال», «ما زال موجودًا» | the same write | `findings[]` with `of`; or its place `well` | `open[]` without it once it is said whether, and when, it is looked at again | 409 `finding_answered` with by whom | as above | B-03-03 |
| Photos of a finding | `POST /clinical/patients/:id/attachments` (A-07), then the write above | | | 400 `unknown_photo` | as A-07 | B-03-03 |
| Offline, refused on return (`exam-offline`, `exam-refused`) | the same write from the device, in order with the teeth | `takenFrom` (`visitId`, `madeOn`) when it goes into a later draft | a second `Examination` of the visit, `offline` with its real day | 409 `visit_signed` → kept on the device with its last day; `take_into` or drop | who wrote it | B-03-03 |
| «أضف إلى الملاحظة» (`exam-note`): the examination and the risks; later tests, a session, an operation | `PUT /clinical/visits/:id/note`, `GET /clinical/visits/:id` (A-07) | the lines, by B-01b 5, 16, 17; gains `careInNote[]` (`kind`, `id`, `version`) beside `dentalRecords` | `careInNote[]`: what is in the note already, and what changed since | as A-07 | as A-07 | B-03-03; the kinds of B-03-05 and B-03-07 by them |
| The mark of a waiting finding on the chart, the last examination and open findings on the file | `GET /clinical/patients/:id/teeth`, `…/summary` | | gain `openFindings[]`; `examination` (`on`, `byName`, `open`) | | as today | B-03-03 |

### Tooth tests and the root canal
Drawn by B-03-08.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| All of a mouth: the tooth's page, the marks, earlier days (`tests-*`, `canal-*`, `mouth-begun*`) | `GET /clinical/patients/:id/teeth` (B-01) | | `Mouth` gains `tests[]` (`ToothTest`), `canals[]` (`CanalTreatment`), `operations[]` (`OperationNote`, B-03-07); the mark «بدأ ولم يكتمل» of today and of any past day is `dental-care`'s function over them | | as B-01 | B-03-05 |
| Writing tests | `PUT /clinical/visits/:id/tooth-tests` (new) | `commandId`, `deviceTime`, `rows[]` (`id`, `expectVersion`, `tooth`, `comparedWith`, the values; null: not done) | `tests[]`, the visit's `version` | 409 `stale`; 400 `range` (electric 0–80) | the dentist, or `dental.chart.assist` in the draft | B-03-05 |
| The diagnosis (b 3) | `POST /clinical/visits/:id/teeth` (B-01) | `diagnosis` | the list `dental_diagnoses` in a new version with «لب سليم» and «نسج ذروية سليمة» | | the dentist | B-03-05 |
| «ابدأ سحب العصب», from the tooth on the chart, the plan or the treatments | `POST /clinical/visits/:id/canal-treatments` (new) | `commandId`, `deviceTime`, `treatmentId`, `tooth`, `recordId` (always sent), `plan` (true: the record is new and is planned in the same act), `baseVersions`, `after`, `ask`, `safetyAnswer`, `consentAnswer` | `CanalTreatment`, `MouthPart` | 200 with `refused` `needs_answers` (above); 409 `already_open` with it, `impossible` with its reason, `stale_tooth` | the visit's dentist | B-03-05 |
| A session: canals, values, the values said once for the canals of a state, «كلها» (`canal-work`, `canal-second`) | `PUT /clinical/visits/:id/canal-treatments/:treatmentId` (new) | `commandId`, `deviceTime`, `after`, `canals[]` (`id`, `name`, `takenOff`, `values` of today: a field with null takes today's back; `seen`: the newest value the person saw), `session` | `CanalTreatment`, the visit's `version` | 409 `canal_changed` with both values, on that canal alone, the others are written (`canal-clash`); 400 `range` (length 0.1–60; outside 8–35 the client asks), `correction_reason`; 409 `consent_changed` (`canal-consent`), `not_open` | the dentist, or `dental.chart.assist` in the draft | B-03-05 |
| Whose value counts, after two wrote | the same write | `settles[]` (`canal`, `field`, `value`) | both stay under it with their authors | | the dentist | B-03-05 |
| A session that was written on the wrong tooth | the same write | `wrongSessions[]` (`visitId`, `reason`) | the session stays readable, marked; its values no longer count. When none is left, «بدأ خطأً» is allowed | 400 `reason_required` | the dentist | B-03-05 |
| A value of an earlier visit corrected (`canal-fix`) | the same write | `corrects` (the reason, ≤ 200) | the newest value marked «تصحيح» | 400 `correction_reason` | the dentist | B-03-05 |
| The consent changed between two sessions | the same write | `consentAnswer` `went_on` | kept with who and when, not asked again until the end | | the dentist | B-03-05 |
| «اكتمل», canals left, with the charge, under an agreement, without a plan (`canal-finish*`) | `POST /clinical/visits/:id/teeth` (B-01, B-02) | `mark_done`; gains `canalsAnswer` (`went_on`) | refused once as `needs_answers` with `canals` (`left[]`, `notFound[]`, `withoutLength[]`, `oddLength[]`), beside the charge | 409 `clash_open` → the canal | the visit's dentist | B-03-05 |
| «تراجع عن «اكتمل»» in the same visit | the same route | `undo` | the treatment `open`, the line removed as B-02b 8 has it | 409 as B-02 | the visit's dentist | B-03-05 |
| «إيقاف», «تابع العلاج», «بدأ خطأً» (`canal-stop`, `canal-stopped`, `canal-unfinished`) | `POST /clinical/visits/:id/canal-treatments/:treatmentId/state` (new) | `commandId`, `expectVersion`, `to` (`stopped`, `open`, `mistake`), `reason`, `leftWith` | `CanalTreatment`; going on after a signed end makes a new planned record tied to the same plan treatment and line | 409 `has_sessions` (a mistake with sessions that stand), `not_open`, `tooth_out`; 400 `reason_required` | the visit's dentist | B-03-05 |
| «ضعها في خطة» | `POST /clinical/patients/:id/plans`, `PUT /clinical/plans/:id` (B-02) | `records[]` | | as B-02 | as B-02 | B-03-08 |
| Done without this page (b 13) | `POST /clinical/visits/:id/teeth` | `mark_done` | asked as before an operation; «سجّل القنوات» opens a treatment that is finished | | the visit's dentist | B-03-05 |
| Offline; a session not linked yet (`canal-offline`, `canal-unlinked`) | the writes above from the device, in order with the teeth; client for the shelf | `takenFrom` (`visitId`, `madeOn`) when it goes into a later draft | | `earlier_refused`, `visit_signed` → «لم تُربط بعد»: linked to the open treatment of that tooth, or dropped; the queue goes on. A test and a surgery note use the same shelf | who wrote it | B-03-05 |
| 30 days without a session, on the file | `GET /clinical/patients/:id/summary` | | gains `unfinishedCanals[]` (`tooth`, `state`, `sessions`, `lastOn`, `lastByName`, `leftWith`, `next` (its appointment or null), `waitsSince`) | | `clinical.notes.view` | B-03-05 |

### The begun canal in the plan, at reception and in the patient's copy
Drawn by B-03-08.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The plan at the dentist | `GET /clinical/patients/:id/plans` | | `PlanItem` gains `begun` (null, or `on`, and with `clinical.notes.view` `sessions`, `lastOn`); a begun one has no removal | declining or stopping it: `begun` in the preview | as B-02 | B-03-05 |
| Reception | `GET /billing/patients/:id/plans`, `GET /billing/plan-answers` | | `DeskPlan.items[]` and `rows[]` gain `begun` (yes or no, no day, no canal); a "no" to a begun one comes first | | `dental.plans.view`, `dental.plans.accept` | B-03-05 |
| Stopping a plan that holds it | `POST /billing/plans/:id/stop/preview` (B-02) | | gains `begun[]` (`itemId`); its sessions only with `clinical.notes.view` | | as B-02 | B-03-05 |
| The patient's copy of the teeth | `POST /clinical/visits/:id/release/teeth/preview` (B-01) | | `MouthCopy` gains `begun` on a tooth; `changesSince` names begun, stopped, finished; no canal, no test | | as B-01 | B-03-05 |

### Extraction and surgery
Drawn by B-03-10.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| «ابدأ القلع», one or several; «جراحة أخرى» (`surgery-one`, `surgery-several`, `surgery-other`, `surgery-drain`) | `POST /clinical/visits/:id/operations` (new) | `commandId`, `deviceTime`, `operationId`, `recordIds[]` or `other`, `teethConfirmed`, `ask`, `safetyAnswer`, `consentAnswer` | `OperationNote` | `needs_answers` as above; 409 `record_changed`, `already_open` with it; 400 `place_needed` | the visit's dentist | B-03-07 |
| What can be another surgery | `GET /clinical/dental-services` (B-02) | | gains `surgery` (no item of the chart fits it) | | as B-02 | B-03-07 |
| The note (`surgery-hurt`, `surgery-root`) | `PUT /clinical/visits/:id/operations/:operationId` (new) | `commandId`, `expectVersion`, `deviceTime`, `after`, the fields that changed | `OperationNote`, the visit's `version` | 409 `stale`; 400 `range` (cartridges 0–20, stitches 0–60), `out_in_past` | the dentist, or `dental.chart.assist` in the draft | B-03-07 |
| «تم اليوم» of extractions | `POST /clinical/visits/:id/teeth` | one `mark_done` for each tooth that came out, in one request | the chart's answer; `OperationNote.teeth[].removed` is read from the chart | as B-01, B-02 | the visit's dentist | B-03-07 |
| «تم اليوم» of another surgery, and taking it back | `POST /clinical/visits/:id/operations/:operationId/done`, `…/undo` (new) | `commandId`, `expectVersion`, `ask`, `charges` | `OperationNote`, `charges[]` (`AppliedToothCharge`): through B-02's one write | `needs_answers`; 409 `in_words` (nothing to charge), `already_done` | the visit's dentist | B-03-07 |
| A piece of root on the chart, and taking it out later (`surgery-root`, `root-before`) | `POST /clinical/visits/:id/teeth` | `add` of the root piece with or after the extraction; `add` or `mark_done` of an extraction there while a piece stands | `packages/dental-chart` learns both; planning an implant or a bridge there names it (`would_stand_over`) `GET …/summary` gains `rootPieces[]` (`tooth`, `since`) | `impossible` before the extraction | the visit's dentist | B-03-07 |
| Another way than what is charged | `OperationNote.points[]` `way_differs` | | both names; no price changes | | | B-03-07 |
| Stitches that wait (`surgery-stitches`) | `GET …/teeth`, `…/summary`; `POST /clinical/visits/:id/operations/:operationId/stitches-out` (new) | `commandId`, `on` (null: taken back, in the visit that said it, until it is signed) | `stitches.takenOutOn` | 409 `none_waiting` | the dentist, or `dental.chart.assist` | B-03-07 |
| The follow-up for them | `PUT /clinical/visits/:id/follow-up` (A-07) | | offered with the day | | as A-07 | B-03-10 |
| Opened by mistake | `POST /clinical/visits/:id/operations/:operationId/close` (new) | `commandId`, `expectVersion`, `reason` | `closed` | 409 `already_done` | the visit's dentist | B-03-07 |
| Signing points at what does not agree | client, from `OperationNote.points[]` | | a begun canal is no such point | signing goes on | as A-07 | B-03-10 |
| A signed note, its addendum (`surgery-signed`) | `POST /clinical/visits/:id/addenda` (A-07) | gains `about` (`operationId`) | | | as A-07 | B-03-07 |

### «تعليمات للمريض»
Drawn by B-03-11.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| What fits this visit, a child, no text, no account, the app switched off (`give-*`) | `GET /clinical/visits/:id/handouts` (new) | | `offered[]` (`HandoutText`, `because`: the work it goes with, `given`), `others[]`, `given[]` (`GivenHandout`), `phone` (the branch's), `app` (`on`, `off`, `no_account`), `mayGive`, `mayPrint`, `mayRelease` | | `clinical.notes.view` | B-03-09 |
| «أعطِ المريض» | `POST /clinical/visits/:id/handouts` (new) | `commandId`, `items[]` (`documentId`, `kind`, `source`, `version`, `line` ≤ 500), `print`, `app` | `given[]`: one paper of A-08 each, all or none | 409 `text_changed` with the new one, `text_hidden`, `already_given`; 403 `app_off`; 400 `link_in_text` | `clinical.notes.write`; `app` also `clinical.release` | B-03-09 |
| Printing, a copy | `POST /clinical/documents/:id/prints` (A-08) | | `PageData` with the kind `handout` | as A-08 | `clinical.documents.print` | B-03-09 |
| «هل خرجت الورقة؟»: «خرجت», «لم تخرج» | client, as A-08 43 | | a copy that did not come out leaves the first one printed | | | B-03-11 |
| Taking it back: the wrong patient, another reason (`give-cancelled`) | `POST /clinical/documents/:id/cancel` (A-08) | | leaves the app by itself for the wrong patient; else stays there marked | as A-08 | who gave it, as A-08; reception says that the paper came back by `…/recovered` (A-08) | B-03-09 |
| At reception, «أوراق اليوم»; timeline, the tooth's history (`desk-papers`, `file-papers`) | the routes of the table below | | | | | B-03-09 |
| Offline | client | | says that it needs the network; it stays offered | | | B-03-11 |

### The clinic's texts, and which treatment gets which
Drawn by B-03-11.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The list (`own-texts`) | `GET /clinical/handout-texts` (new) | | `kinds[]` (`kind`, `revision`, `versions[]`, `shifa` or null, `services[]`), `mayWrite`, `mayMap` | | `clinical.notes.view` | B-03-09 |
| The editor, an empty part pointed out (`own-texts-edit`) | `PUT /clinical/handout-texts/:kind` (new); a kind of the clinic's own: the same with an id | `commandId`, `expectVersion`, `title`, `parts` | the kind with its new version | 409 `stale`; 400 `link_in_text`, `empty_text`; an empty part is no error | owner (`clinical.setup.manage`) or a dentist | B-03-09 |
| Stop using it | `POST /clinical/handout-texts/:kind/archive` (new) | `commandId`, `expectVersion` | Shifa's again, or none | 409 `stale` | as above | B-03-09 |
| «مع أي علاج» | `PUT /billing/services/:id` (A-06) | `dental` gains `handoutKind` (null: none; `suggested`: Shifa's; else a kind). On a write an absent one changes nothing | `ServiceDetail` | | `billing.setup.manage`: the owner alone | B-03-09 |
| The kind switched off for the app | `GET`, `PUT /settings/patient-app` (A-11b) | `kinds` gains `handout`, optional: absent changes nothing | on until the owner turns it off | | `clinic.settings.manage` | B-03-09 |

### The handout in the patient app
Drawn by B-03-12.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The row in «ملفي» (`phone-list`) | `GET /patient/papers` (A-11b) | | `MyPaperKind` gains `handout`, sent only to an app version that knows it; `state` `cancelled` → «ملغاة» | | patient; file | B-03-09 |
| Open, large text, dark, cancelled, offline, error (`phone-*`) | `GET /patient/papers/:id` (A-11b) | | gains `handout` (`title`, `parts`, `line`, `forChild`, `clinicPhone`); kept on the phone once opened | 410 `withdrawn` → the copy is erased | patient; file | B-03-09 |
| The push | A-11b's | | "something new is in your file": no title, no kind | | | B-03-09 |

### Dental prescription templates
Drawn by B-03-11.

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The list, a warning, an allergy, a child (`rx-*`) | `GET /clinical/rx-templates` (A-08) | gains `visitId` | without `visitId` no dental one is listed; templates gain `dental`, `warning` (null: none), `allergy` (the recorded one a line would meet); dental ones first, only for a verified dentist; `none` `child` in their place under 18 | | as A-08 | B-03-09 |
| Taking one | `PUT /clinical/prescriptions/:id` (A-08) | gains `platformTemplate` (`id`, `listVersion`, `warningSeen`) | every check of A-08 runs on the lines as always | 409 `warning_not_seen`, only when it is sent | as A-08 | B-03-09 |

### Admin web, «القوائم السريرية»
Drawn by B-03-04 (questions) and B-03-11 (handouts, templates).

| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The questions with their sentences (`admin-questions`) | `GET /platform/clinical-lists`, `…/versions`, `…/items`, `…/diff`, `…/review`, `…/enable`, `…/hide` (A-07) | | `ClinicalListKey` gains `safety_questions`; an item carries the question, what a yes asks, its risk and the sentence for each kind of work with its source | as A-07 | super admin | B-03-02 |
| The handouts (`admin-handouts*`) | the same | | gains `handouts`; the review names a dentist | | super admin | B-03-09 |
| The templates (`admin-rx`) | the same | | `rx_templates` in a new version with `dental` and `warning`; the review names a pharmacist or a doctor; never live without the drug list | 409 `drugs_hidden` (A-08 58) | super admin | B-03-09 |

## The new kind of paper on A-08's routes
`handout` passes through every route that lists or opens papers. B-03-09 owns it, with a test per route.

| Route | `handout` |
|---|---|
| Read, file, print | `clinical.documents.print` or `clinical.notes.view` |
| Timeline | the row with its title; for reception the row without it |
| «أوراق اليوم» at reception | «تعليمات للمريض», never the treatment, the text's name or the tooth |
| `PUT /clinical/documents/:id/release` | allowed with `clinical.release` |
| Export of the clinic | with the papers, as printed |
| An app version that does not know it | not listed, not counted as new |

## Where it crosses other parts
Each row of the specs' tables with its owner and its proof. The [audit of B-02](../../audits/B-02-2026-12-30.md) found its faults between slices, so a row belongs to exactly one.

| Crosses | Owner | Proof |
|---|---|---|
| a: history and alerts | B-03-02 | API: a yes; the item ended in the history; the chip gone; the next page of a 8 shows the disagreement |
| a: prescriptions and letters | B-03-02 | API: penicillin said yes, amoxicillin warns; a referral with a bone injection of 2021 says it as past. The page after warfarin was prescribed against twelve noes: B-03-05 |
| a: «تم اليوم», charge and consent, one question | B-03-05 | API: all three missing, asked and kept once; the command twice; without `ask` nothing refused; offline then online |
| a: extraction; the prototype's warning becomes the page | B-03-08 | journey |
| a 19, b 18, c 9: each place that asks whether a visit is empty, or the patient was seen | B-03-03, B-03-05, B-03-07 | one table-driven test over all those places, extended by each |
| b: chart | B-03-05 | every row of b 5 by real chart commands, and a merge |
| b: plan, and the patient's own "no" | B-03-05 | API: answer, stop, booking; finished after the "no" |
| b: charging | B-03-05 | three visits, two dentists, the command twice, offline: one line; signed, marked wrong, continued, finished: one line |
| b: consent | B-03-05 | signed 7 months before the end; refused, withdrawn, turned 18 between two sessions; done with nothing begun |
| b: patient's copy | B-03-05 | the test of excluded fields gains canals and tests |
| c: chart, a piece of root | B-03-07 | recorded; on an old day; taken out months later and undone; under a planned implant; in the copy; the first extraction undone |
| c: plan and charge | B-03-07 | done from the note, pressed again in the plan: one line; a drained abscess of a plan: done, charged once, taken back |
| c: consent | B-03-07 | signed for 38 and not for 48: asked for 48 alone |
| c: papers and app | B-03-09 | the table above, the owner's switch |
| all: two charts merge | B-03-02, B-03-03, B-03-05, B-03-07 | each merges its own tables with the visit; two answers that differ: not asked; two open treatments on one tooth: both shown |
| all: export, isolation, support reads audited | each slice for its tables | the export table, isolation cases, route matrix |

## Missing or weak in the API that exists, fixed there
- A-07: a medicine has only `anticoagulant`; it learns `risk` and `past`, and every reader of current medicines leaves the past ones out (B-03-02).
- A-07: self-reported items are confirmed one by one; a doctor confirms them all in one write (B-03-02).
- A-07: the template engine holds text alone; it learns coded answers, by an ADR (B-03-02).
- B-01: `MouthPart` tells what a command touched; it gains the canal treatments and notes that hang on those records, or a screen would show an old state after «تم اليوم» (B-03-05).
- A-07: the note knows which tooth records are in it, and nothing else; it learns `careInNote[]` (B-03-03).
- B-02: `needs_charge` and `needs_consent_answer` are two answers one after the other; `needs_answers` asks once (B-03-05).
- B-02: no screen can mark a treatment done that has no item on the chart; the surgery note does (B-03-07).
- B-01: the chart refuses a root piece at an extracted tooth, and an extraction there (B-03-07).

## Rules the drawings settled
- An answer never replaces what stood in the file. Another name stands beside the old one; a severe allergy never turns mild by an answer.
- «لا تغيير» waits for who answers, and for an answer about a medicine prescribed here after a "no". Pregnancy and breastfeeding are never part of it.
- An INR slip carries only its day, so it counts as old as it can be: yesterday's is 47 hours.
- Any yes about the jaw joint, or an opening under 35 mm in an adult, asks for a look. It is no diagnosis.
- An examination that was refused offline never joins today's own: the visit then holds two.
- Every planned extraction stands on the page before with a tick; those ticked are one operation, and the button names each with its side.
- A canal not found is not counted as filled, nor as left to fill.
- Finished stays open to the pen until signing. Taking back «اكتمل» or «تم اليوم» is an act of its own; undoing a word never does it.
- A begun canal has no removal on the mouth or in the plan.
- After «تم اليوم» the surgery note changes neither the tooth nor the bill.
- A cancelled handout is not offered again to the wrong patient in that visit. What it says never waits for the clinic to open stays true, and the page says so.
- A clinic's own text shows no urgent lines but its own; the editor says that they are missing.

## Not in the contract
The mark «بدأ ولم يكتمل» needs no field: an old day, the print and the tooth's history draw it from `canals[]` with `dental-care`. An assistant with `dental.chart.assist` writes values and never begins, finishes, stops, settles or corrects. A member without `clinical.release` gives on paper alone; without `clinical.documents.print`, to the app alone. Children's doses, interactions, dose limits, WhatsApp, a handout given by itself, reading lengths from a device.
