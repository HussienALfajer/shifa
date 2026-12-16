# Spec A-07: visit and clinical record — visit note, vitals, diagnoses, history, attachments, sign and lock

Status: Approved by the owner 2026-12-16 · Date: 2026-12-16 · Risk tier: T0 (patient clinical data, tenancy/RLS, permissions, migrations, file storage, audit) · Owner: product owner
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
25. Attachments added after their visit was signed are allowed and marked «أُضيف بعد التوقيع». An attachment is never deleted: «أُرفق خطأً» hides it with a reason (uploader or doctor), audited; the owner sees hidden ones and may restore.
26. A-06's expense takes an optional photo through the same upload (OD-196).

Offline (OD-232)
27. A draft open on a device keeps what is typed in IndexedDB for that visit; offline the screen says «غير متصل · حُفظ على الجهاز» and sends on reconnect with the version it started from (criterion 7 on conflict; the local text is kept until accepted). Opening, signing, addenda and services need the network and say so. Sign-out warns of unsent text and queued uploads, then deletes them.

Audit and access (CLN-27, PLT-47)
28. Each open of a visit writes one `clinical.visit_viewed` row; each clinical write (visit, vitals, diagnosis, history, attachment, sign, addendum, hide) one row with before/after in the protected audit table. Support sessions read only and are marked.
29. Every answer carries `allowed` actions for the member, the visit state and the session, so no screen offers what the server refuses.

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
Admin web: **«القوائم السريرية»**: the diagnosis list's versions, review metadata and enable.
Component: the decimal text field (OD-214), drawn with every state; others the design slice proposes.

## Out of scope
Prescriptions, drug catalogue, allergy-to-drug warnings, medical reports, plan bundles, printing and letterhead (A-08); patient self-reported history from the app and release to the app (A-11, OD-14); clinic template variants and a template editor (CLN-30, later); specialty packs and widgets (Phases B, C); ICD-11 mapping; DICOM (imaging); voice dictation; record retention (OD-13); offline opening or signing of visits.

## Open questions
None.
