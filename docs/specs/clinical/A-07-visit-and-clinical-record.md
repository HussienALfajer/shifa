# Spec A-07: visit and clinical record — visit note, vitals, diagnoses, history, attachments, sign and lock

Status: Approved by the owner 2026-12-16; amended by A-07-01's drawings 2026-12-16 (criteria 30–64) · Date: 2026-12-16 · Risk tier: T0 (patient clinical data, tenancy/RLS, permissions, migrations, file storage, audit) · Owner: product owner
Builds on [A-03](../patients/A-03-patients.md), [A-05](../scheduling/A-05-queue-and-reception-day.md) and [A-06](../billing/A-06-billing-three-currencies.md). Domain: [clinical-records](../../domain/clinical-records.md). Decisions: ADR-0009, ADR-0021, ADR-0023, ADR-0031, ADR-0035, ADR-0046, ADR-0047, ADR-0053; OD-106, OD-140, OD-187, OD-196, OD-214, OD-226 to OD-236. One spec by the owner's choice (OD-226), above the usual size.

## Goal
When a patient enters the room the doctor has a visit open for them: the alerts that matter at the top, the vitals the assistant took, a SOAP note that fills fast from phrases and the last visit, diagnoses from a curated Arabic list or free text, the services done (straight onto the day's invoice), and a follow-up booked in one tap. The doctor signs when ready; signed content never changes and corrections are addenda. History (allergies, chronic diseases, medications, surgeries) and attachments (photos and PDFs, uploaded with resume) live on the chart and feed every later visit. A-07 builds the versioned template engine with the platform's core template (packs come with Phases B and C) and the platform's first file storage. Prescriptions, reports, plan bundles and printing are A-08.

Requirements: CLN-01 (alerts, problems, medications and visits cards), CLN-02, CLN-03 (visits and attachments; prescriptions and reports in A-08), CLN-04 to CLN-07, CLN-08 (link to A-05's «التالي»), CLN-09 to CLN-12, CLN-13 (source field only; the app is A-11), CLN-14, CLN-15, CLN-24 to CLN-29, CLN-31, CLN-32 (BMI), CLN-35, CLN-37 (review metadata on the seed lists), CLN-38, PLT-44 (treating doctor from visits, OD-140), PLT-47; OD-187 (doctor picks services), OD-196 (expense photo), OD-214 (decimal field).

## User stories
- Assistant → «ريم أحمد» is «في الانتظار» → «العلامات الحيوية» from her queue card → 130/85, 37.9 °C (shown amber «مرتفع»), 64 kg, 160 cm, BMI 25.0 → the visit opens as a draft with these values.
- Doctor → «التالي» on «دوري» → Reem's visit opens: chips «حساسية: بنسلين · ضغط مزمن» → «نفس الزيارة السابقة» for the examination, edits it, picks «التهاب البلعوم الحاد (J02.9)», adds the service «معاينة» → «موعد متابعة · أسبوعان» → «توقيع».
- Receptionist → a patient brings a lab result → «إرفاق ملف» on the chart → photographs it → uploaded with progress; she never sees the chart's clinical content.
- Doctor → the evening after → «بانتظار التوقيع (3)» → opens and signs each.
- Doctor → finds a wrong dose in a signed note → «ملحق» with reason «تصحيح» → the addendum shows under the original with author and time.
- Doctor → the internet drops while writing → «غير متصل · حُفظ على الجهاز» → it reconnects → the note is sent and «محفوظ» returns.

## Acceptance criteria
The visit (CLN-04, CLN-08; OD-227, OD-228)
1. A visit belongs to one chart, one doctor member and one branch, with an optional appointment (at most one visit per appointment), the visit type (the appointment's type, else chosen), states draft «مسودة» and signed «موقّعة», and timestamps.
2. A visit opens by itself at the first of: today's appointment moves to «في الغرفة», or vitals or an attachment are recorded for it; leaving the room and returning («أعِده للانتظار», «تراجع») reuses it. A doctor may open «زيارة بدون موعد» from the chart (today, their active branch, themselves as doctor). Opening needs the network.
3. Opening a visit adds its doctor to the chart's treating doctors (PLT-44, OD-140).
4. «انتهى» and «التالي» (A-05) never require signing; a cancelled or no-show appointment keeps a visit that has content, marked with the appointment's state.

Note and template engine (CLN-04, CLN-05, CLN-28, CLN-29)
5. The note is a response to the platform core template `shifa:core/visit-note` (sections: chief complaint, present illness, examination, assessment, plan, follow-up advice); the response stores `url|version`. Published template versions are immutable, defined in code, and a test fails if a published version's content changes or a `linkId` is reused with a new meaning; a saved response renders identically after a newer version is published.
6. Each section takes free text, platform quick-pick phrases (seed, with review metadata, CLN-37), and the doctor's saved phrases «عباراتي» (add from selected text, edit, delete); «نفس الزيارة السابقة» copies that section from the chart's last signed visit by any doctor for edit.
7. The draft saves itself (at most 3 s after typing stops) with a version; a save against a stale version answers 409 `stale_visit` and the screen shows both texts for the doctor to keep one.

Vitals (CLN-06, CLN-32; OD-214, OD-233)
8. Vitals: systolic/diastolic blood pressure (mmHg), pulse (/min), temperature (°C, one decimal), weight (kg, one decimal), height (cm), SpO₂ (%, optional); BMI computed with its formula version, inputs and result stored. Decimals are typed through the new `@shifa/ui` decimal field and stored as exact decimals, never floats.
9. Values outside plausible limits are refused (400 `vital_implausible`, e.g. temperature 25–45, pulse 20–250); values outside the reference range for the patient's age band (under 1, 1–17, 18 and over) are shown «مرتفع» or «منخفض». Platform defaults carry review metadata (CLN-37); the owner edits the ranges per clinic in «الإعدادات السريرية».
10. A visit may hold several vitals sets, each with time and recorder; the chart shows the trend of each vital over the last visits.

Diagnoses (CLN-09 to CLN-11; OD-230)
11. A diagnosis is either a list item (Arabic and English name, code system `ICD-10`, its version, the code) or free text, with optional laterality (right, left, both) as its own field and certainty (confirmed, provisional).
12. The platform's curated general list (~300 diagnoses, Arabic names written by us) ships with review metadata and is hidden until the super admin enables its reviewed version (OD-17); until then the doctor picks free text, their favourites and their recent diagnoses. Search is Arabic-normalised (ADR-0034) over both names and the code.
13. Each diagnosis is active or resolved; signing adds the visit's active diagnoses to the chart's problem list «المشكلات النشطة»; a doctor resolves a problem later with a date.

History and alerts (CLN-01, CLN-02, CLN-12, CLN-13)
14. History items: allergy (agent, reaction, severity mild/moderate/severe) or «لا حساسية معروفة»; chronic disease (list item or text, since year); current medication (free text until A-08's catalogue, dose, «مضاد تخثر» flag); past surgery (name, year); family and social notes. Each records source (clinic, or self-reported for A-11), recorder and date. Items are edited with history and ended («لم يعد قائماً», reason), never deleted.
15. Alert chips (allergies, chronic diseases, anticoagulant, pregnancy with expected date, hidden after it, and items flagged «تنبيه») appear on the chart summary and every clinical screen header, only to holders of `clinical.notes.view`.
16. The chart gains cards: alerts, active problems, current medications, last visits; and a timeline of visits and attachments in reverse order, filtered by type and doctor.

Services and follow-up (CLN-07; OD-187, OD-235)
17. The doctor adds services from the price list in the visit; they become lines of the appointment's draft invoice (created if none; if it is already issued, a new draft for the same patient and visit), so reception sees them in «بانتظار الدفع اليوم». A line the doctor added may be removed while its invoice is a draft. Prices show only to holders of `billing.view`.
18. «موعد متابعة» opens A-04's booking with the doctor, branch, type and a date of today plus the chosen interval (1 week, 2 weeks, 1 month, 3 months, other) prefilled; the visit records the booked appointment.

Sign, lock, addenda (CLN-24 to CLN-26; OD-228, OD-234)
19. Only the visit's doctor signs, online, and only a visit with a chief complaint or a diagnosis. Signing locks note, vitals, diagnoses and services of the visit; any write to them answers 409 `visit_signed`. Signing extracts vitals to observations and diagnoses to conditions (CLN-31).
20. A signed visit takes addenda from any doctor member who may view the chart: text, required reason (correction, late entry, result, other), author, time; the original stays visible above them.
21. Drafts older than the organization setting `clinical.unsigned_after_hours` (4–72, default 24) appear on the doctor's «بانتظار التوقيع» list with a count on «دوري»; the owner sees the count per doctor.

Attachments and file storage (CLN-14, CLN-15; OD-196, OD-231, OD-236)
22. Staff with the right attach JPEG, PNG, WebP or PDF up to 20 MB, from the camera or a file, to a chart with a type (lab result, outside report, film photo, photo, other), a date and an optional visit. Images are resized in the browser (long side 2560 px) before upload; a thumbnail is kept.
23. Uploads are chunked and resume after a connection loss from the last confirmed chunk; progress is shown; a failed or offline upload stays queued on the device and retries; the server checks the type by content, not the name.
24. Files live in one Garage bucket per tenant, encrypted at rest with a per-tenant key (mechanism in a new ADR at the plan), never publicly readable; they are served only through the API after a permission check, by links valid at most 5 minutes; every open is audited.
25. Attachments added after their visit was signed are allowed and marked «أُضيف بعد التوقيع». An attachment is never deleted: «أُرفق خطأً» hides it with a reason (criterion 54), audited; the owner sees hidden ones and may restore.
26. A-06's expense takes an optional photo through the same upload (OD-196).

Offline (OD-232)
27. A draft open on a device keeps what is typed in IndexedDB for that visit; offline the screen says «غير متصل · حُفظ على الجهاز» and sends on reconnect with the version it started from (criterion 7 on conflict; the local text is kept until accepted). Opening, signing, addenda and services need the network and say so. Sign-out warns of unsent text and queued uploads (criterion 58).

Audit and access (CLN-27, PLT-47)
28. Each open of a visit writes one `clinical.visit_viewed` row; each clinical write (visit, vitals, diagnosis, history, attachment, sign, addendum, hide) one row with before/after in the protected audit table. Support sessions read only and are marked.
29. Every answer carries `allowed` actions for the member, the visit state and the session, so no screen offers what the server refuses.

Amendments from the drawings (A-07-01, approved by the owner 2026-12-16; "gap n" and "improvement n" are the slice file's numbers)
30. **«التالي» leaves a draft** (gap 1): «التالي» and «انتهى» end the visit as a draft; it counts in «بانتظار التوقيع» once older than the setting. «التالي: N» sits in the visit's bar and calls A-05's next without returning to «دوري» (improvement 2).
31. **Conflicts per section** (gap 2): each note section has its own version; a stale save answers 409 `stale_visit` with only the conflicting sections and saves the others; the screen shows both texts of each conflicting section, nothing merged.
32. **Reason for visit** (gap 3): reception's reason shows as a hint under the chief complaint, never as note text.
33. **Alert severities** (gap 4): a severe allergy is critical (the only red); chronic disease and anticoagulant are warnings; a flagged note and pregnancy are info; «لا حساسية معروفة» and «لم تُسجَّل الحساسية» are told apart. Every severity shows an icon and a word.
34. **Copy forward** (improvement 1): «نفس الزيارة السابقة» copies one section, marked with the source visit, doctor and date until edited, with «تراجع عن النسخ»; never the chief complaint, vitals or diagnoses.
35. **«من الملف»** (improvement 3): the visit shows the chart's allergies, chronic diseases, current medications and last visit beside the note.
36. **Services by the doctor** (gap 5): the doctor adds lines to today's draft invoice and removes only lines they added while it is a draft; reception sees «أضافه الطبيب»; prices only with `billing.view`.
37. **Diagnosis list not live** (gap 6): until a reviewed version is live the picker offers free text, favourites and recent; list search is off.
38. **Addenda** (gaps 7–8; improvement 4): «أخرى» needs a short reason (≤ 80 characters); an addendum may name the section it concerns, which is then marked «عليه ملحق»; addenda are immutable (a wrong one is corrected by another); addenda are never kept on the device; the visit's doctor is notified when another doctor adds one.
39. **Diagnoses offline and duplicates** (gaps 9–10): on a device with the visit open, favourites, recent and free text work offline and the additions are sent with the draft; the same diagnosis twice in one visit is refused (409 `duplicate_diagnosis`).
40. **Picker order and laterality** (improvements 5–6): the patient's active problems come first, then favourites and recent; side is asked only for list items marked `lateral`.
41. **«عباراتي»** (gaps 11–12; improvements 7–8): a doctor's phrases belong to the person across every clinic they work in (the one person-level table, readable and writable only by its person, holding only text the doctor typed into it), with an optional short label, at most 50 per section and 500 characters each, no duplicate in a section; a doctor hides platform phrases from their own suggestions; each phrase keeps a use count and last use, ordered by the doctor or by use.
42. **Unsigned drafts** (gaps 13–14; improvements 9–10): drafts of a doctor who left stay, readable on the chart as «لم تُوقَّع», signed by no one else and counted on the owner's view with «غادر العيادة»; empty drafts are neither counted nor signable and their doctor deletes them in one action; the list has a quick review panel that signs and moves to the next, and shows today's drafts (not counted) for signing early.
43. **Vitals offline** (gap 15): on a device with the visit open, vitals are saved with their real time, checked for plausibility on the device and sent on reconnect, marked «بعد المزامنة» for the doctor.
44. **Children's BMI** (gap 16): computed and shown without a category under 18 («يُقرأ على منحنى العمر»).
45. **Decimal slip and vitals trend** (improvements 11–12): a value that is implausible but plausible with one decimal place offers «هل تقصد 37.9؟»; each vitals field shows the previous value and a sparkline of the last five sets.
46. **Merged chart** (gap 17): the kept chart shows the merged chart's visits and files marked with its file number; history items and problems are combined once.
47. **Owner with the clinical toggle off** (gap 18): the clinical tab stays, with a state naming the toggle and that opens are audited.
48. **Chart reading** (improvements 13–14): a visit can be read in its timeline row (chief complaint, diagnosis, vitals; audited as a view); the chart's vitals trend is one card with a vital switcher and the range line.
49. **Self-reported items** (gap 19): shown dashed «ذكره المريض» until a doctor confirms them («أكّده»), which records the clinic as source under that doctor.
50. **History offline and rules** (gap 20): history is read-only offline; an allergy saved while «لا حساسية معروفة» is set ends that statement the same day; a second active allergy with the same agent is refused.
51. **History aids** (improvements 15–16): the allergy editor offers common-agent chips from a reviewed platform list (CLN-37), free text still allowed; «راجعتُه اليوم» stamps the whole history with reviewer and date.
52. **Several files and background upload** (gaps 21–22; improvements 17–18): up to ten files at once share type, date and visit; uploads continue after the dialog closes, shown in a tray in the top bar; a photo can be rotated a quarter turn before upload.
53. **Viewer and metadata** (improvements 19–20): the viewer steps through the chart's files; type, paper date and visit can be corrected after upload, audited.
54. **Who hides a file** (gap 23): the uploader within 24 hours, or a doctor of the patient at any time; the owner restores.
55. **Files offline** (gap 24): attachments are not viewable offline and nothing of them is cached on the device.
56. **Clinical settings** (gaps 25–26; improvements 21–22): a range change applies to new readings only (the mark is stored with the reading); a new platform defaults version waits for the owner, keeping the clinic's own values; child bands stay unmarked until the clinical advisor reviews them or the clinic sets its own; the settings show a sample tile and a change log from the audit table.
57. **Expense photo** (gap 28): a failed photo never blocks the expense; it can be attached later from the expense line until the session is approved.
58. **Sign-out with unsent work** (gap 27; improvement 23): the warning lists unsent text, vitals, diagnoses and queued uploads; online «أرسلها ثم اخرج» sends then signs out; offline the member may keep them on the device encrypted with a key bound to that member (sent when they sign in again; no other member sees or sends them) or delete them after a second question.
59. **Components** (ADR-0046): DecimalField, GroupedPicker, AlertChip, VitalTile with trend, NoteSection, UploadRow and AttachmentThumb exist in `@shifa/ui` with every drawn state before the UI code slices use them.
60. **Platform clinical lists** (gaps 29–30): admin web's «القوائم السريرية» manages every platform list (diagnoses, common allergens, platform phrases, vital range defaults); versions are defined in code and their review is recorded there; one version is live for every clinic at a time; enabling and hiding take a reason of 10–500 characters and are audited; hiding returns doctors to free text and favourites. A saved diagnosis keeps the list version it was chosen from.
61. **«ما تغيّر»** (improvement 24): two versions of a list are compared as added, renamed and removed items before enabling.
62. **The template engine on the client** (analysis 4, OD-238): screens render the note from the same definition package as the server; the server validates every section against the version in the response.
63. **Privacy of the new routes**: no clinical text, file name or patient identifier in any URL, query string or realtime signal; searches send text in a POST body.
64. **Every row of the screen contract** is proven by the owning API slice's contract tests.

## Edge cases
- Two devices edit one draft: criterion 7. The doctor leaves the clinic: their drafts stay listed for the owner; nobody else signs them (addenda only after signing).
- A walk-in's visit has an appointment (A-05 walk-in); «زيارة بدون موعد» has none and no queue entry.
- A merged chart (A-03) moves its visits, history and attachments to the kept chart; the read-only chart links to it.
- An iPhone photo arrives as JPEG through the browser picker; a raw HEIC file the browser cannot read is refused with «صيغة غير مدعومة».
- Age unknown (estimated DOB): the band uses the estimated age. Under-one weight in grams is out; kg with one decimal.
- «my patients only» (A-03 criterion 11) applies to visits, history and attachments.

## Permissions
| Key | Grants | Default roles |
|---|---|---|
| `clinical.notes.view` (exists, sensitive) | read visits, history, alerts, attachments | doctor, assistant (owner by toggle, OD-106) |
| `clinical.intake.write` | vitals, history, attachments, hide own attachment | doctor, assistant |
| `clinical.notes.write` | note, diagnoses, services, follow-up, sign own, addenda; requires a doctor role | doctor |
| `clinical.attachments.upload` | attach without reading (sees only own uploads' names and state) | receptionist, doctor, assistant |
| `clinical.setup.manage` | ranges, unsigned period, restore hidden attachments | owner |
The accountant holds none. A doctor reads only their own patients when «my patients only» is on.

## Money, abuse and privacy
- All tables tenant-scoped with FORCE RLS and isolation cases; the bucket and key are the tenant's only.
- Clinical text, values, diagnoses and file names never reach application logs, telemetry, error reports or URLs; audit rows live only in the protected audit table.
- Upload limits: 20 MB per file, 50 files per chart per day, rate-limited per member; content-type sniffing; PDFs are never rendered server-side in A-07.
- Services follow A-06's money rules; the doctor never sets a price.
- Synthetic data only (ADR-0023); the seed lists carry reviewer and date.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | API tests: auto open on room and on first vitals, reuse on return, manual visit, one per appointment, treating doctor added, done without signing |
| 5–7 | Unit tests of the engine (immutable version hash, `linkId` reuse fails, old response renders identically); API tests of phrases, «نفس الزيارة السابقة», 409 `stale_visit` |
| 8–10 | Unit tests of BMI, limits and age bands; API tests of owner ranges; decimal round trip without float |
| 11–13 | API tests: hidden list until enabled, free text, laterality, problem list on sign, resolve; search golden set with Arabic variants |
| 14–16 | API tests of history edits and ending, sources, alert chips present for viewers and absent for the receptionist |
| 17–18 | API tests: services onto the draft, new draft when issued, removal, prices hidden without `billing.view`; follow-up prefill |
| 19–21 | API tests: sign rules, every write after sign 409, extraction, addenda by another doctor, unsigned list by setting |
| 22–26 | API tests of types by content, size, resume after a cut chunk, link expiry, hide and restore, expense photo; storage test: another tenant's key cannot read, stored object is not plaintext |
| 27 | Browser test: offline typing kept across reload and sent on reconnect; conflict shown |
| 28–29 | Route permission matrix; one audit row per read and write, no clinical text in logs (leak test); isolation cases for every new table |
| 30–58, 60–63 | The owning API slice's tests per contract row ([A-07-screen-contract.md](A-07-screen-contract.md)); browser tests in the UI code slices for 30, 31, 34, 39, 43, 45, 52, 58 |
| 59 | Component stories, RTL and axe checks, screenshot against the sheet (A-07-10) |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (assistant vitals → doctor note → sign; attachment upload with a cut; addendum) |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark.
Doctor (desktop, 10-inch tablet; phone for reading, vitals and a short note):
- **Visit** «الزيارة»: header with patient, age, alert chips and state; SOAP sections with phrases and «نفس الزيارة السابقة»; vitals; diagnoses picker; services; follow-up; attachments of the visit; «توقيع». States: loading, draft saving/saved, offline saved on device, conflict, signed (read-only with addenda), signing refused (empty), no permission, error.
- **Addendum** dialog; **diagnosis picker** (list, favourites, recent, free text; list hidden state); **«عباراتي»** manager.
- **«بانتظار التوقيع»** list: empty, items with age, loading.
Assistant and doctor:
- **Vitals** dialog from the queue card and the visit: values, BMI, range marks, implausible error, trend sparkline.
- **History** editor per type: empty, items, ended items, self-reported label.
Chart (every viewer of clinical content):
- **Chart summary cards**: alerts, active problems, medications, last visits; **timeline** with filters; **attachments gallery** and **viewer** (image zoom, PDF pages, hidden items for the owner). States: empty, loading, error, no permission (receptionist sees only «إرفاق ملف»).
Reception: **«إرفاق ملف»** dialog with type, date, camera or file, progress, queued, failed, too large, unsupported.
Owner: **«الإعدادات السريرية»** (ranges per age band, unsigned period); «صندوقي» expense dialog gains the photo.
Admin web: **«القوائم السريرية»**: every platform clinical list (diagnoses, common allergens, platform phrases, vital range defaults) with its versions, review metadata, «ما تغيّر», enable and hide (criteria 60–61).
Components (approved at A-07-01): the decimal text field (OD-214), GroupedPicker, AlertChip, VitalTile with trend, NoteSection, UploadRow, AttachmentThumb, each with every state. Screen-to-API contract: [A-07-screen-contract.md](A-07-screen-contract.md).

## Out of scope
Prescriptions, drug catalogue, allergy-to-drug warnings, medical reports, plan bundles, printing and letterhead (A-08); patient self-reported history from the app and release to the app (A-11, OD-14); clinic template variants and a template editor (CLN-30, later); specialty packs and widgets (Phases B, C); ICD-11 mapping; DICOM (imaging); voice dictation; record retention (OD-13); offline opening or signing of visits.

## Open questions
None.
