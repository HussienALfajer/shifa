# A-07-01 Design slice: every A-07 screen and the screen-to-API contract

Status: Merged ([#289](https://github.com/HussienALfajer/shifa/pull/289), 2026-12-16) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-07-01-design-and-screen-contract`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), section "Screens" (all of it), criteria 1–29 as seen on screen · Requirements: CLN-01 to CLN-15, CLN-24 to CLN-29, CLN-31, CLN-32, CLN-35, CLN-37, CLN-38, PLT-44, PLT-47 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, OD-80, OD-214, OD-226 to OD-236

First slice of A-07 (ADR-0047, ADR-0053): nothing of A-07 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-07 screen in Play (the assistant's vitals from the queue card, the doctor's visit from «التالي» to «توقيع» with phrases, «نفس الزيارة السابقة», a diagnosis and a service, the conflict and offline states, an addendum, «بانتظار التوقيع», the chart's cards and timeline, history editors, an attachment uploaded with a cut and hidden by mistake, then the owner's and super admin's screens), keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-07-02 to A-07-09 build and A-07-11 to A-07-15 draw from.

## Plan
**Research first** (ADR-0053): the repository's research (`docs/research/README.md`: RN-07 competitors, RN-11 the reception day, the clinical and template notes cited by `docs/domain/clinical-records.md`), then Claude's own research where it is thin (SOAP note screens in outpatient EMRs, quick-pick phrases and "copy last visit" practice, vitals entry and range marking by age, ICD-10 pickers with local-language names, allergy and medication history editors, alert banners and alert fatigue, signing and addenda in EMRs, resumable mobile photo upload of lab papers, offline drafting), cited in this file.

Every board as in A-06-01: Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components (Drawer, Dialog, AlertDialog, RecordHeader, RecordList, DescriptionList, Combobox, MultiCombobox, NumberInput, SegmentedControl, Tabs, Callout, PageBanner, Badge, Toast, EmptyState, Skeleton, EditableList, QueueCard); `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024 (the doctor's 10-inch tablet), phone 390 for reading, vitals and a short note; Western digits (OD-20); synthetic names and values from `@shifa/testing` only; every state reachable; checked for literal colours, unknown tokens and hand-drawn copies before showing. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049), below the A-06 rows; the admin screen on "Shifa Screens · Admin web".

Synthetic scenario: the A-05/A-06 clinic «مجمع النجار الطبي», فرع الشهباء; the spec's stories (ريم أحمد with penicillin allergy and chronic hypertension, 130/85, 37.9 °C, J02.9, «معاينة», follow-up in two weeks; a lab paper photographed at reception; an addendum «تصحيح»; three drafts waiting in the evening; a dropped connection while writing).

### Checkpoint 1 — the doctor's visit (owner approval, one screen at a time)
- `A07Visit` «الزيارة»: header (patient, age, alert chips, state), SOAP sections with platform phrases, «عباراتي» and «نفس الزيارة السابقة», vitals block, diagnoses, services (prices only with `billing.view`), follow-up, the visit's attachments, «توقيع». States: loading, draft saving/saved, offline «غير متصل · حُفظ على الجهاز», conflict (both texts), signed read-only with addenda, signing refused (empty), no permission, error; desktop, tablet, phone.
- `A07Addendum` dialog; `A07DiagnosisPicker` (list, favourites, recent, free text, laterality, certainty; list hidden until enabled); `A07Phrases` «عباراتي» manager; `A07Unsigned` «بانتظار التوقيع» (empty, items with age, loading) and its count on «دوري».
- `A07Vitals` dialog from the queue card and the visit: values with the decimal field, BMI, «مرتفع»/«منخفض» by age band, implausible error, trend sparkline.

### Checkpoint 2 — the chart, history and attachments (owner approval)
- `A07Chart` summary cards (alerts, active problems with resolve, current medications, last visits) and the timeline with type and doctor filters; states empty, loading, error, no permission (reception sees only «إرفاق ملف»), merged chart.
- `A07History` editor per type (allergy / «لا حساسية معروفة», chronic disease, medication with «مضاد تخثر», surgery, family and social, pregnancy with expected date): empty, items, edited with history, ended «لم يعد قائماً», self-reported label, «تنبيه» flag.
- `A07Attach` «إرفاق ملف» (type, date, optional visit, camera or file, resize, progress, queued, failed, resumed, too large, unsupported HEIC); `A07Gallery` and `A07Viewer` (image zoom, PDF pages, «أُضيف بعد التوقيع», «أُرفق خطأً» with reason, hidden items and restore for the owner).

### Checkpoint 3 — owner, super admin and the other clinic screens (owner approval)
`A07ClinicalSettings` «الإعدادات السريرية» (ranges per vital and age band with platform defaults, unsigned period 4–72 h); the owner's per-doctor unsigned count; A-06's expense dialog in «صندوقي» with the photo; admin web `A07ClinicalLists` «القوائم السريرية» (diagnosis list versions, review metadata, enable); the sign-out warning with unsent text and queued uploads. Every screen: empty, loading, error, read-only (support), permission-denied.

### Analysis (all checkpoints; Arabic board for the owner, English in the repository)
1. **Screen-to-API contract** `docs/specs/clinical/A-07-screen-contract.md` in the A-06 form: each screen and state → route, request and response fields (vitals as decimal strings, never JSON numbers; template responses as `url|version` plus items by `linkId`), every error (`stale_visit`, `visit_signed`, `vital_implausible`, upload errors) and the screen's behaviour, the `allowed` actions, permission, owning slice A-07-02 to A-07-09. Upload protocol (session, chunk, commit, resume, link) listed step by step. No clinical text, file name or patient identifier in a URL, log or audit field.
2. **Existing API met by these screens** (A-03 chart and merge, A-04 booking, A-05 queue moves and «دوري», A-06 invoices and expenses, settings cascade, team roles and toggles): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once, each with its source, what it adds, lines and slice; kept ones added to the spec as numbered criteria (from 30).
4. **The template engine on the client**: whether the visit screen renders the note from the same template definition package as the server (Claude's recommendation: one shared package, the server authoritative), for the owner to keep or change.
5. **Missing components** on their own sheets with every state (ADR-0046): the decimal text field (OD-214, required) and candidates such as an alert chip, a vital tile with range mark and sparkline, a note section with phrase chips, an upload row with progress and resume, an attachment thumbnail.

### Checkpoint 4 — re-plan
`/slice-plan` re-estimates A-07-02 to A-07-15 with the contract and the kept improvements; each slice file gains a "From A-07-01" section with its contract rows and components. The owner approves the final count before A-07-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,900 in the repository (contract ~1,300 with the upload protocol and `allowed` table, spec amendments ~300, slice and roadmap updates ~300).

## Stopped at
Checkpoints 1–3 approved (2026-12-16). Checkpoint 4 done (2026-12-16): [contract](../specs/clinical/A-07-screen-contract.md) written, spec amended with criteria 30–64, A-07-02 to A-07-15 re-estimated with a "From A-07-01" section each; the owner approved the count (fifteen) and closed OD-238 with the recommendation (2026-12-16).

## What is drawn: «الزيارة» (screen 1 of 7, checkpoint 1)
Boards on the Proposals page, row «الزيارة» (from y 132000): `A07Visit` (desktop 1440 with the state panel, light and dark), `A07VisitTablet` (the doctor's tablet 1024), `A07VisitPhone` (390), and the sheet `A07SheetAlertChip` for the three proposed components; styles in `a07/a07.css`, tokens only.
- **Layout.** Breadcrumb from «دوري»; RecordHeader (compact on tablet and phone) with sex, age, draft or signed, the doctor, visit type, the appointment (time, queue number, in room since) and branch; the alert chips row with the save state at its end; two columns: the note, diagnosis, services, follow-up and addenda on the left, vitals, «من الملف» and the visit's files on the right; a sticky bar with «توقيع», «التالي: 15» and a line saying why.
- **Note.** The six sections of `shifa:core/visit-note` 1.0.0, each a Textarea with «نفس الزيارة السابقة» (not on the chief complaint), then «عباراتي» chips before the platform phrases; «عباراتي» menu in the card head to save the selected text or manage phrases.
- **Diagnosis.** Combobox searching Arabic, English or code with the version line («2026.1 · راجعها المستشار السريري»), favourites chips, rows with code, English name, ICD-10 2019, certainty and a menu (certainty, side, to favourites, remove). When the platform list is not active: free text only, rows marked «نص حر».
- **Services.** «معاينة» from the appointment type on today's draft invoice; quick chips and «من قائمة الأسعار»; prices only for a doctor with `billing.view`.
- **Follow-up.** SegmentedControl (week, two weeks, month, 3 months, other date), the date and the nearest free time, «احجز المتابعة» opening A-04's booking prefilled; booked shows the badge.
- **Vitals.** VitalTile per value with unit; «مرتفع ↑» / «منخفض ↓» as words; who measured and when; the range set named under the grid.
- **States (panel).** Opened from «التالي» (empty note, vitals from the assistant, reason for visit as a hint), saved draft, saving, copied section, «عباراتي» open, diagnosis list not active, prices shown, follow-up booked; offline (page banner, «غير متصل · حُفظ على الجهاز», sign and network actions disabled with the reason); conflict on «الفحص» (both texts side by side, «أبقِ نصّي» / «أبقِ المحفوظ», nothing merged); sign question (what locks, the problem list entry); sign refused when empty (field error and callout); signed (read-only sections, lock note, the addendum «تصحيح» under the original, a file «أُضيف بعد التوقيع», toast); another doctor's draft (read-only); appointment cancelled with content; walk-in visit; reception without `clinical.notes.view` (EmptyState, attach still possible); support session (read-only banner); loading; error.

### Design system check
Real components only: RecordHeader, Badge, Callout, PageBanner, Textarea, Combobox, Menu, SegmentedControl, Button, IconButton, Skeleton, EmptyState, AlertDialog, Toast, CountBadge, Avatar, Icon. Status never by colour alone (icon and word on every alert, save state and vital mark). The critical clinical alert uses the locked `--shifa-color-alert-critical-*` tokens and is the only red; danger callouts use the status tokens. No literal colours and no unknown token in `a07/a07.css` or the boards (checked by script). Western tabular digits; codes, units and English names isolated left-to-right.

### Spec gaps (ف, amber on the board)
1. What «التالي» does to an unsigned visit: drawn as ending the visit and leaving it a draft until signed (it then counts in «بانتظار التوقيع»); the spec does not say whether «التالي» may leave a draft behind.
2. Conflict granularity: drawn per section (only «الفحص» conflicts, the other sections saved); the spec says "both texts" but not whether the unit is the note or the section.
3. The reason for visit from reception: drawn as a hint under the chief complaint, not prefilled text; the spec does not say where it lands.
4. Which alerts the header shows and their severity source: drawn as allergy (critical when severe), chronic condition and anticoagulant (warning), note (info), plus «لا حساسية معروفة» and «لم تُسجَّل الحساسية»; the spec lists alerts without severities.
5. Services from the visit: drawn as the doctor adding lines to today's draft invoice with prices hidden without `billing.view`; the spec does not say whether the doctor may add or remove lines or see prices.
6. The diagnosis list not yet active in the platform (CLN-37 review pending): drawn as free text with favourites and recent; the spec does not say what the doctor sees before activation.

### Improvements (blue on the board)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 1 | «نفس الزيارة السابقة» per section, marked with source visit, doctor and date until edited, with «تراجع عن النسخ»; never vitals or diagnoses | Research: copy-forward (UCSF, Penn, Geisinger) | `copiedFrom` on a section in the draft | ~120 | A-07-06, A-07-11 |
| 2 | «التالي: 15» in the visit's bar, so the doctor calls the next patient without going back to «دوري» | [RN-11 §4] speed; A-05 «دوري» | reuses A-05's call endpoint | ~40 | A-07-11 |
| 3 | «من الملف» side card: allergies, chronic conditions, current medications, last visit beside the note | [RN-11 §4] one-screen history | summary block in the visit read | ~90 | A-07-05, A-07-11 |

### Owner review
Approved 2026-12-16: gaps 1–6 kept as drawn (they become spec amendments at checkpoint 4), improvements 1–3 kept, layout kept.

### Missing components (screen 1)
Drawn on `A07SheetAlertChip` with every state: **AlertChip** (critical, warning, info, none; self-reported dashed; compact with «+N»), **VitalTile** (normal, high, low, not measured), **NoteSection** (editing, copied, phrase chips mine and platform, disabled chip, read-only). Built in A-07-10 after approval.

## What is drawn: «الملحق» (screen 2 of 7, checkpoint 1)
Boards: `A07Addendum` (desktop with the state panel), `A07AddendumTablet`, `A07AddendumPhone`, row «الملحق» under the component sheet. A dialog over the signed visit (read-only note, «موقّعة: الأصل لا يتغيّر», the alert chips, the addenda card).
- **Dialog.** Title «ملحق على زيارة 16/12/2026» with the patient and file number and the promise that the original stays; reason as a RadioGroup (تصحيح, إضافة متأخرة, نتيجة, أخرى) with a line each; «اذكر السبب» when «أخرى»; «على قسم (اختياري)» Select; the text (Textarea, count of 2,000, «لا يُعدَّل بعد الحفظ»); «إلغاء» and «أضِف الملحق».
- **After saving.** The addendum under the original, oldest first, with reason badge, section, author and time; the section it concerns marked «عليه ملحق: تصحيح»; toast.
- **States (panel).** Empty, correction on a section, late entry, result, other with its reason, missing reason and text (field errors), saving, saved, closing with unsaved text (AlertDialog: nothing is kept on the device), another doctor adding (info callout: shown under their name, the visit's doctor is told), offline (banner, save disabled, «لا يُحفظ على الجهاز»), server error (text kept), the assistant (no button, a read-only note), support session (read-only).

### Design system check
Real components: RadioGroup, Select, Input, Textarea, Button, IconButton, Callout, AlertDialog, Toast, PageBanner, RecordHeader, Badge, Menu, Avatar, Icon; the dialog is the a02 `.modal` from the Dialog's tokens (the bundle's Dialog holds no fields); AlertChip from screen 1. No literal colours.

### Spec gaps (continued)
7. «أخرى» drawn with a required short reason («اذكر السبب», 80 characters) shown with the addendum; criterion 20 names «other» without saying what it carries.
8. An addendum drawn as immutable once saved (no edit, no delete, no hide; a wrong addendum is corrected by another); the spec does not say. Also drawn: addenda are not kept on the device offline (criterion 27 says addenda need the network), and the visit's doctor is told when another doctor adds one (a notification the spec does not list).

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 4 | «على قسم» on an addendum, and the section in the original marked «عليه ملحق» | Research: addenda labelled and tied to what they amend (Noridian, MedPro) | optional `linkId` on the addendum | ~70 | A-07-07, A-07-11 |

### Owner review
Approved 2026-12-16: gaps 7–8 and improvement 4 kept as drawn.

## What is drawn: «منتقي التشخيص» (screen 3 of 7, checkpoint 1)
Boards: `A07DiagnosisPicker` (desktop with the state panel), `A07DiagnosisPickerTablet`, `A07DiagnosisPickerPhone` (full-screen on the phone). A dialog from «أضف تشخيصًا» on the visit, over the visit's diagnosis card and the «المشكلات النشطة» card.
- **Picker.** The list's version line; one search field over Arabic (normalised: أ إ آ ا, ة ه, ى ي), English and code; before typing: this patient's diagnoses (active problems), «مفضلتي», «آخر ما استعملت»; while typing: «من القائمة · N» with the typed part in bold (never colour), code and English name, «مفضلتي» and «في الزيارة» badges; «أضف "…" نصًا حرًا» always last; no result: EmptyState plus the free-text row; keyboard line (↑ ↓, Enter, Esc).
- **Chosen.** Name, code and English with «تغيير»; certainty (مؤكد, مبدئي) as SegmentedControl; side (يمين, يسار, الجهتان) only for a diagnosis that has one; «أضف إلى الزيارة».
- **Problem list.** «المشكلات النشطة» with «حُلّت»: a dialog with the date (DatePicker) and an optional note; resolved rows stay with their date.
- **States (panel).** Open, Arabic search, normalisation, code, English, no result, chosen with and without side, already in the visit (warning, not added twice), added (toast: added to problems at signing), list not active (free text and favourites, gap 6 as approved), offline, resolve, resolved.

### Design system check
Real components: Input, SegmentedControl, DatePicker, Callout, EmptyState, Badge, Button, IconButton, Menu, Toast, RecordHeader, PageBanner; the dialog is the a02 `.modal`; option rows are drawn from tokens as a listbox (the bundle's Combobox cannot hold grouped sections with badges; see missing components). Matches in bold, not colour. No literal colours.

### Spec gaps (continued)
9. Offline diagnoses: drawn as favourites and recent kept on the device, list search off, free text on, and what is added kept in the draft on the device until sent; criterion 27 covers typed text but not diagnoses.
10. The same diagnosis twice in one visit: drawn as refused with a warning (change certainty or side on its row instead); the spec does not say.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 5 | «تشخيصات هذه المريضة» (her active problems) first, before favourites and recent | Research: patient's previous diagnoses first (PMC5977598, PMC4420016) | the problem list in the picker's read | ~50 | A-07-04, A-07-12 |
| 6 | «الجهة» shown only for diagnoses that have a side (a `lateral` flag on list items) | [RN-08 §9] laterality as its own field | `lateral` on the curated list | ~40 | A-07-04, A-07-12 |

### Missing components (screen 3)
**GroupedPicker**: a dialog listbox with titled groups, rows with a bold match, secondary line and badges, a free-text row and keyboard navigation. Drawn on the screen and on `A07SheetDecimal`.

### Owner review
Approved 2026-12-16: gaps 9–10 and improvements 5–6 kept as drawn.

## What is drawn: «عباراتي» (screen 4 of 7, checkpoint 1)
Boards: `A07Phrases` (desktop with the state panel), `A07PhrasesTablet`, `A07PhrasesPhone`. A page under «حسابي», also reached from «عباراتي ← إدارة عباراتي…» in the visit.
- **Layout.** The six sections of the template as tabs with counts (a column on desktop, a scrolling row on tablet and phone); for the chosen section: the doctor's phrases in the order they appear in the visit (short label badge, «استُعملت N مرة · آخرها …», up and down, a menu: edit, move to another section, delete), a search, and the platform phrases of that section with «أخفِ» / «أظهِر».
- **Writing.** «عبارة جديدة» and «احفظ النص المحدد في عباراتي» from the visit (section prefilled; nothing of the patient is stored): section, optional short label shown on the chip, text up to 500 characters; a duplicate in the same section refused as a field error; editing says earlier visits are not changed; delete asks first and gives «تراجع».
- **States (panel).** List, most used, search, empty section, limit reached, from selected text, new, duplicate, saved, edit, delete question, deleted with undo, a platform phrase hidden, offline (phrases still work in the visit from the device; saving needs the network), loading, error.

### Design system check
Real components: Select, Input, Textarea, SegmentedControl, CountBadge, Badge, Button, IconButton, Menu, Callout, EmptyState, Skeleton, AlertDialog, Toast, PageBanner; the section tabs are drawn from tokens as a tablist (rows with a CountBadge); no literal colours.

### Spec gaps (continued)
11. Scope of «عباراتي»: drawn as the doctor's own, shared across every clinic the doctor works in (a person-level setting, not per tenant), with a short label for the chip; the spec does not say whether phrases belong to the person or to the clinic membership. If per clinic, the line changes to «في هذه العيادة».
12. A limit of 50 phrases per section, 500 characters each; the spec sets none.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 7 | Hide a platform phrase from my suggestions («أخفِ» / «أظهِر») | Research: fewer, relevant chips beat nesting (PMC12118348, PubMed 38882418) | per-doctor hidden list | ~80 | A-07-06, A-07-11 |
| 8 | Use count and last use per phrase, with order «ترتيبي» or «الأكثر استعمالًا» | Research: autotext use curves (PMC10110827) | a counter on use | ~60 | A-07-06, A-07-11 |

### Owner review
Approved 2026-12-16: gaps 11–12 (phrases belong to the doctor across clinics) and improvements 7–8 kept as drawn. The contract must state that «عباراتي» is person-level data crossing tenants; A-07-06 reviews it with the isolation rules.

## What is drawn: «بانتظار التوقيع» (screen 5 of 7, checkpoint 1)
Boards: `A07Unsigned` (desktop with the state panel), `A07UnsignedTablet`, `A07UnsignedPhone`. A tab of «دوري» («الدور الآن» · «بانتظار التوقيع · N»); the count also sits on «دوري» in the navigation.
- **Doctor.** Drafts older than `clinical.unsigned_after_hours` (default 24 h), oldest first: patient, file number, visit time and kind, age badge (warning past a day), readiness badge («جاهزة للتوقيع» or «تنقصها الشكوى أو التشخيص», the sign rule of criterion 19); «مراجعة» and «فتح الزيارة». Below: today's drafts, not counted, signable now; then empty drafts, not counted, with «احذف الفارغة».
- **Quick review.** A side panel with the alerts, the note read-only, diagnosis, vitals and services; «توقيع» (online only), «فتح للتعديل», «التالية: 2 من 3»; signing gives a toast and the count drops.
- **Owner.** «بانتظار التوقيع في العيادة» under «السجل السريري»: per doctor the count and oldest draft; a doctor who left keeps the count with «غادر العيادة» and a note; a link to «الإعدادات السريرية» for the period; the owner never signs for a doctor.
- **States (panel).** List, review, signed from review, nothing waiting, offline (list as loaded, signing off), loading, error, owner view.

### Design system check
Real components: CountBadge, Badge, Button, IconButton, EmptyState, Skeleton, Callout, Toast, PageBanner, AlertChip (A-07-10); the review panel and the tab strip are drawn from tokens (`.usDrawer`, `.usTabs` in `a07.css`; the A-06 drawer was not reused because its classes are not in the shared stack). No literal colours.

### Spec gaps (continued)
13. Drafts of a doctor who left the clinic: drawn as kept, readable on the chart marked «لم تُوقَّع», signed by no one else, counted on the owner's view with «غادر العيادة»; the spec does not say.
14. Empty drafts (opened at «في الغرفة», nothing written): drawn as not counted and not signable, deletable by their doctor in one action; otherwise every no-show after «في الغرفة» grows the count.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 9 | Quick review panel: read and sign from the list, then «التالية» | Research: batch sign-off of pending notes reduces backlog (end-of-day charting) | the list returns readiness; the panel reuses the visit read | ~120 | A-07-07, A-07-12 |
| 10 | Today's drafts under the list (not counted), so the doctor can sign before the period passes | Research: same-day closure shortens time-to-sign | one more query window | ~30 | A-07-07, A-07-12 |

### Owner review
Approved 2026-12-16: gaps 13–14 and improvements 9–10 kept as drawn.

## What is drawn: «العلامات الحيوية» (screen 6 of 7, checkpoint 1)
Boards: `A07Vitals` (desktop with the state panel), `A07VitalsTablet`, `A07VitalsPhone`. A dialog from the assistant's queue card («العلامات الحيوية»; it opens the visit as a draft when none is open) and from the visit's vitals block (the doctor).
- **Fields.** Blood pressure as two boxes (systolic / diastolic, mmHg), pulse (/min), temperature (°C, decimal field), SpO₂ (%, optional), weight (kg, decimal field), height (cm); units at the field end, values left-to-right with tabular digits. Under each field: «مرتفع ↑» / «منخفض ↓» as a word, arrow and the range of the patient's age band; the previous value with a sparkline of the last five visits. BMI computed live with its formula version, «لا يُحسب دون الطول» without height. «قيست HH:MM بيد …» and the range set in use.
- **Errors.** Implausible values (criterion 9) block saving with a field error naming the limits; a missing decimal point (379) offers «هل تقصد 37.9؟».
- **States (panel).** Empty, filled with high values, all normal, low SpO₂, no height, decimal slip, implausible pulse, child of 6 (child band, placeholder ranges marked as such), a second set in the same visit (the first kept with its time and recorder), saving, saved (toast), offline, error.

### Design system check
Real components: Button, IconButton, Callout, PageBanner, Badge, Avatar, Icon, Toast; the field boxes stand for the new decimal field (OD-214) and VitalTile's sparkline, both drawn on their own sheets before checkpoint 1 closes. Status by word and arrow, never colour alone; amber only (`--shifa-color-alert-warning-fg`), errors by status danger tokens. No literal colours; unknown tokens caught by the script and replaced.

### Spec gaps (continued)
15. Vitals offline: drawn as saved on the device with the real measurement time, plausibility checked on the device, sent on reconnect and shown to the doctor «بعد المزامنة»; criterion 27 does not cover vitals. Opening a visit still needs the network (criterion 2), so offline vitals attach to a visit already open on that device.
16. BMI for children: drawn as computed and shown without a category («يُقرأ على منحنى العمر»); the spec computes BMI but sets no rule for under 18.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 11 | Decimal slip catch: an implausible value that becomes plausible with one decimal offers «هل تقصد 37.9؟» | Research: entry errors in vitals (missed decimal points) are common in manual entry | client rule only | ~30 | A-07-12 (A-07-10 field) |
| 12 | Previous value and a five-visit sparkline under each field | Research: trend beside entry aids spotting change; criterion 10 already has the trend on the chart | the dialog reads the last five sets | ~60 | A-07-03, A-07-12 |

### Owner review
Approved 2026-12-16: gaps 15–16 and improvements 11–12 kept as drawn.

## What is drawn: component sheets (7 of 7, checkpoint 1)
Board: `A07SheetDecimal`, light and dark, beside `A07SheetAlertChip`.
- **DecimalField** (OD-214, required): value as exact decimal text with `onValueChange(text)`, `scale`, `min`/`max` as text, `unit` or `prefix`, `allowNegative`, `size` sm|md, `disabled`, `readOnly`, `label`, `hint`, `error`; `inputmode="decimal"`. States drawn: empty, filled, focus while typing («64.» accepted mid-entry), Arabic-Indic digits and the Arabic decimal comma normalised («٣٧٫٩» → «37.9»), comma for point, an extra decimal place refused with an error (never rounded silently), out of limits, currency prefix with thousands separators after blur, percentage with two places, negative refused, disabled, read-only small. Used by vitals (A-07-12) and replaces `NumberInput` on «إعدادات الفوترة» and «عمولة الأطباء» (OD-214).
- **GroupedPicker**: titled groups (`group` role), options with a bold match, secondary line (code, English), badges, a disabled option with its reason, the free-text row last, loading, empty and offline; keyboard ↑ ↓ across groups, Home/End, Enter, Esc, `aria-activedescendant` on the search field. A dialog on desktop and tablet, full screen on the phone. Used by the diagnosis picker now and later lists (A-08 medicines, services).
- **VitalTile trend**: the approved VitalTile gains a sparkline of the last five values (last point marked, no axes, an `aria-label` listing the values; hidden under two values); states normal rising, high, low, flat, two values, one value.

All three are built in A-07-10 after approval, with `packages/ui` stories, RTL and axe checks.

### Owner review
Approved 2026-12-16: the three sheets kept as drawn. **Checkpoint 1 is approved** (gaps 1–16, improvements 1–12, components AlertChip, VitalTile with trend, NoteSection, DecimalField, GroupedPicker).

## What is drawn: «ملف المريض» (checkpoint 2, screen 1 of 4)
Boards: `A07Chart` (desktop with the state panel), `A07ChartTablet`, `A07ChartPhone`. The «السجل السريري» tab of A-03's patient file, beside «البيانات», «التاريخ المرضي», «المواعيد», «الفواتير».
- **Header.** RecordHeader (compact on tablet and phone) with the alert chips row under it (critical allergy, chronic disease, a self-reported item dashed).
- **Timeline.** Visits and attachments, newest first, grouped by month; filter by type (الكل, الزيارات, الملفات) and doctor; each visit with kind, diagnosis, doctor, time and badges (مسودة, موقّعة, ملحق); a row expands to read the chief complaint, diagnosis and vitals in place; «فتح الزيارة» / «عرض»; «إرفاق ملف».
- **Side cards.** Active problems with «حُلّت»; current medications from history (prescriptions are A-08); the vitals trend (criterion 10) with a vital switcher, the range line and out-of-range points filled.
- **States (panel).** Summary, a visit read in its row, filtered to files, no match, new patient (empty cards and timeline), merged chart, reception (no `clinical.notes.view`: EmptyState with «إرفاق ملف»), owner with the toggle off (OD-106), support session (read-only), loading, error.

### Design system check
Real components: RecordHeader, Badge, Button, IconButton, SegmentedControl, Select, Callout, PageBanner, EmptyState, Skeleton, Icon, Avatar; AlertChip (A-07-10); timeline rows, the tab strip and the trend chart drawn from tokens (`.tlRow`, `.usTabs`, `.trend` in `a07.css`); out-of-range points filled and explained in words, not by colour alone. No literal colours, no unknown tokens (script).

### Spec gaps (continued)
17. A merged chart (A-03 merge): drawn as the surviving chart showing the merged record's visits and files with «من 10241», history and problems combined once; the spec does not say what the chart shows after a merge.
18. The owner with the clinical toggle off (OD-106): drawn as the tab present with an EmptyState naming the toggle and that every open is audited, not a hidden tab; the spec does not draw it.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 13 | Read a visit in its timeline row (complaint, diagnosis, vitals) without opening it | Research: summary-first chart review saves navigation | a short summary in the timeline read | ~70 | A-07-05, A-07-13 |
| 14 | The vitals trend as one card with a vital switcher and the range line | Criterion 10 (trend on the chart); research on trend display beside ranges | the last N sets per vital in the chart read | ~90 | A-07-03, A-07-13 |

### Owner review
Approved 2026-12-16: gaps 17–18 and improvements 13–14 kept as drawn.

## What is drawn: «التاريخ المرضي» (checkpoint 2, screen 2 of 4)
Boards: `A07History` (desktop with the state panel), `A07HistoryTablet`, `A07HistoryPhone`. The «التاريخ المرضي» tab of the patient file, also reached from «من الملف» in the visit.
- **Layout.** The alert chips row; «راجعه د. … بتاريخ» with «راجعتُه اليوم»; one card per type: allergy (or the «لا حساسية معروفة» badge), chronic diseases, current medications, past surgeries, family and social, pregnancy. Each item: name and detail, badges (severity, «تنبيه», «لم يعد قائمًا», «ذكره المريض»), who and when, a menu (edit, alert flag, edit history, «لم يعد قائمًا…»).
- **Editors** (one dialog per type): allergy with agent (common-agent chips), reaction, severity and the alert flag; chronic disease (list item or text, since year); medication (free text until A-08, dose, «مضاد تخثر» yes/no); pregnancy (expected date; the alert hides itself after it); end an item (date and required reason; never deleted).
- **States (panel).** Items, empty, «لا حساسية معروفة», edit history (current and struck earlier versions with author and date), ended item (toast), self-reported item from the app (dashed, «أكّده»), new allergy, allergy after «لا حساسية معروفة» (saving ends it), duplicate agent refused, chronic disease, anticoagulant, pregnancy, end with reason, offline (read-only as loaded), loading, error.

### Design system check
Real components: RecordHeader, Badge, Button, IconButton, Menu, Input, SegmentedControl, RadioGroup, DatePicker, Callout, PageBanner, EmptyState, Skeleton, Toast; AlertChip and the phrase chip (A-07-10). Severity is never the red reserved for the critical alert chip (outline badge with an icon and the word). No literal colours, no unknown tokens (script).

### Spec gaps (continued)
19. A self-reported item (from the app, A-11): drawn as dashed with «ذكره المريض» and a «أكّده» action that records the clinic as source under the confirming doctor's name; the spec records the source but not how it changes.
20. History offline: drawn as read-only as last loaded (editing needs the network), because alerts must come from the server's truth; criterion 27 is silent. Also drawn: an allergy saved while «لا حساسية معروفة» is set ends that statement the same day, and a second item with the same agent is refused.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 15 | Common-agent chips in the allergy editor (penicillin, sulfa, NSAIDs, latex, peanut, egg), free text still allowed | Research: coded common allergens reduce free-text variance | a seed list with review metadata (CLN-37) | ~50 | A-07-05, A-07-13 |
| 16 | «راجعتُه اليوم»: a reviewed-by and date stamp for the whole history | Research: allergy and medication reconciliation at each visit | one stamp per chart | ~60 | A-07-05, A-07-13 |

### Owner review
Approved 2026-12-16: gaps 19–20 and improvements 15–16 kept as drawn; the common-agent list needs the clinical advisor's review like the diagnosis list (CLN-37).

## What is drawn: «إرفاق ملف» (checkpoint 2, screen 3 of 4)
Boards: `A07Attach` (desktop with the state panel), `A07AttachTablet`, `A07AttachPhone`. A dialog from the patient file (reception sees only this, criterion 22), and from «ملفات الزيارة» in the visit.
- **Form.** Type (نتيجة تحليل, تقرير من خارج العيادة, صورة شعاعية, صورة, أخرى), the paper's date (not the upload date), an optional visit (today's first); «التقاط صورة» or «اختيار ملف».
- **UploadRow.** Name (left-to-right), size before and after resizing («4032×3024 · 6.1 MB ← 2560×1920 · 1.2 MB»), PDF page count, a progress bar (`progressbar` with value), status in words, stop or remove, retry.
- **States (panel).** Empty, chosen (image resized and a PDF), uploading 45%, cut (paused bar, «يُستأنف وحده من 60%»), resumed, offline queued on the device (dashed), failed with retry (kept on the device), PDF over 20 MB, raw HEIC refused with how to fix it, the 50-per-day limit, dialog closed while uploading (tray in the top bar), done (toast).

### Design system check
Real components: Select, DatePicker, Button, IconButton, Callout, PageBanner, EmptyState, RecordHeader, Badge, Toast, Icon; the pick buttons, UploadRow, the progress bar and the tray are drawn from tokens (`.pickBtn`, `.upRow`, `.bar`, `.upTray` in `a07.css`). **UploadRow** is a missing component: its sheet (every state above, plus thumbnail) is drawn with the gallery sheet at the end of checkpoint 2. No literal colours, no unknown tokens (script).

### Spec gaps (continued)
21. Several files at once: drawn as up to 10 in one go sharing type, date and visit, each with its own row and progress; the spec speaks of «a file».
22. Uploads after the dialog closes: drawn as continuing in the background with a tray in the top bar; the spec has resume and queue but not where a running upload is seen. Queued files stay on the device until sent (the sign-out warning in checkpoint 3 covers leaving them).

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 17 | Upload tray in the top bar: count and progress of running or queued uploads on any page | Research: background upload managers keep staff working while files send | client only | ~80 | A-07-14 |
| 18 | Rotate a photo a quarter turn before upload (lab papers shot sideways) | Research: phone photos of documents are often rotated; EXIF is lost on resize | client only, before resizing | ~40 | A-07-14 |

### Owner review
Approved 2026-12-16: gaps 21–22 and improvements 17–18 kept as drawn.

## What is drawn: «المعرض والعارض» and the attachment sheet (checkpoint 2, screen 4 of 4)
Boards: `A07Gallery` (desktop with the state panel; gallery and viewer on one board), `A07GalleryTablet`, `A07GalleryPhone`, and the sheet `A07SheetUpload`.
- **Gallery.** The «الملفات» tab of the patient file: AttachmentThumb grid newest first (type, paper date, uploader, PDF page count, «أُضيف بعد التوقيع»), type filter, «إرفاق ملف»; for the owner «الظاهرة» / «مع المخفية · N» with hidden items dashed and their reason.
- **Viewer.** Full-window dialog: close, title, «2 من 5» with previous and next across the chart's files, PDF page navigation, zoom out / fit / zoom in, full screen; a side panel with type, paper date, visit, uploader and time, «أُضيف بعد التوقيع», «تعديل البيانات», «أُرفق خطأً…»; for a hidden file (owner) the reason and «أعِده». Opening fetches a link valid 5 minutes after the permission check; a failed or expired link shows «تعذّر فتح الملف» with retry (a new link).
- **Hide.** «أُرفق خطأً؟» with a required reason (ورقة مريض آخر, مكرر, صورة غير مقروءة, سبب آخر); hidden, never deleted; toast with «تراجع».
- **States (panel).** Gallery, filtered, empty, loading, offline, image, zoomed, PDF page 2 of 3, added after signing, file failed to open, hide question, hidden, owner sees hidden, owner restores.
- **Sheet `A07SheetUpload`.** UploadRow (ready, uploading, paused by a cut, queued, failed with retry, done, rejected too large, rejected format, PDF with pages; props listed, `aria-live` for state changes) and AttachmentThumb (image, PDF, after signing, hidden for the owner, selected, loading).

### Design system check
Real components: RecordHeader, Select, SegmentedControl, RadioGroup, Button, IconButton, Badge, Callout, PageBanner, EmptyState, Skeleton, Toast, Icon; the grid, thumbnails, viewer and paper placeholder are drawn from tokens (`.galGrid`, `.gThumb`, `.viewer` in `a07.css`); the paper is a placeholder marked as synthetic. No literal colours, no unknown tokens (script). **Missing components (checkpoint 2):** UploadRow, AttachmentThumb (sheet drawn), built in A-07-10.

### Spec gaps (continued)
23. Who may hide a file: drawn as the uploader within 24 hours, or the patient's doctor at any time; criterion 25 says «uploader or doctor» without a window, which would let reception hide a file any time later.
24. Files offline: drawn as not viewable (links live 5 minutes and nothing is cached on the device), with a banner; criterion 27 is silent and caching clinical images on shared reception devices is a privacy risk.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 19 | Previous / next across the chart's files in the viewer («2 من 5», arrow keys) | Research: image review flows step through a set rather than reopen each | the gallery order in the viewer | ~40 | A-07-14 |
| 20 | «تعديل البيانات»: change type, paper date or visit after upload, with history | Research: misfiled attachments are usually wrong type or date, not wrong patient | a metadata edit route with audit | ~90 | A-07-09, A-07-14 |

### Owner review
Approved 2026-12-16: gaps 23–24, improvements 19–20 and the sheet kept as drawn. **Checkpoint 2 is approved** (gaps 17–24, improvements 13–20, components UploadRow and AttachmentThumb).

## What is drawn: «الإعدادات السريرية» (checkpoint 3, screen 1)
Boards: `A07ClinicalSettings` (desktop with the state panel), `A07ClinicalSettingsTablet`, `A07ClinicalSettingsPhone`. Under «الإعدادات» for holders of `clinical.setup.manage` (owner); one set for every branch of the clinic.
- **Ranges.** A table of vitals (systolic, diastolic, pulse, temperature, SpO₂, BMI) by age band (under 1, 1–17, 18+): low and high through the decimal field, the source under each cell («افتراضي شفاء 2026.1», «قيمة العيادة · who, date», «ينتظر المراجعة», «لا يُصنَّف لهذه الفئة»), «استعد الافتراضي» on clinic values; plausibility limits named as fixed; a sample VitalTile; a line that changes apply to new readings only.
- **Unsigned period.** Hours 4–72 (default 24) with its error.
- **Save.** A sticky bar with the count of unsaved changes, «تجاهل» and «احفظ» (disabled with errors).
- **States (panel).** Platform defaults, edited unsaved, invalid (low above high, 80 hours), saving, saved, clinic values with restore, a new platform defaults version, a manager without the permission, support session, loading, error.

### Design system check
Real components: Button, Callout, PageBanner, EmptyState, Skeleton, Toast, Badge, Menu, Avatar; DecimalField and VitalTile (A-07-10, approved); the table and save bar from tokens (`.rgTable`, `.saveBar`). No literal colours, no unknown tokens (script).

### Spec gaps (continued)
25. Changing a range: drawn as applying to new readings only; a past reading keeps the mark it was recorded with (the mark is stored with the reading). The spec stores BMI inputs but not the range mark.
26. A new version of platform defaults: drawn as a notice; values the clinic set stay, the rest follow the new version after the owner approves it. Also drawn: until the clinical advisor reviews the child ranges, child readings are not marked unless the clinic sets its own values (CLN-37 review metadata).

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 21 | A sample VitalTile showing how a mark appears to the doctor | Design practice: preview of a setting's effect | client only | ~20 | A-07-15 |
| 22 | «سجل التغييرات» of ranges and the unsigned period (who, when, before and after) | The audit table already records clinical setup writes (criterion 28); shown to the owner | a read of the audit rows for this setting | ~70 | A-07-03, A-07-15 |

### Owner review
Approved 2026-12-16: gaps 25–26 (child readings unmarked until reviewed or set by the clinic) and improvements 21–22 kept as drawn.

## What is drawn: expense photo and sign-out warning (checkpoint 3, screen 2)
Boards: `A07Extras` (desktop with the state panel), `A07ExtrasTablet`, `A07ExtrasPhone`.
- **Expense photo** (OD-196, A-06 criterion 23). The «مصروف» dialog of «صندوقي» gains «صورة الإيصال (اختياري)» with the same pick buttons and UploadRow as «إرفاق ملف»; saving waits for a running upload («ينتظر الصورة…»); a failed photo never blocks the expense («احفظ دون الصورة», attach later from its line); a saved expense shows «الإيصال» on its line. Expenses still need the connection (A-06 criterion 27).
- **Sign-out warning.** From the account menu when unsent work exists: a list (unsent text by visit and section, queued files with size); online: «أرسلها ثم اخرج» (progress, then signs out by itself), «ابقَ», «اخرج واحذفها من الجهاز» (asks again, names what is lost); offline: «اخرج وأبقِها على الجهاز» instead of sending.
- **States (panel).** Expense without photo, uploading 60%, ready, failed, saved with the receipt; sign-out online, sending then out, offline, delete question.

### Design system check
Real components: Select, Input, Button (danger for the final delete), IconButton, Menu, Callout, PageBanner, Toast, Icon; DecimalField with the currency prefix and UploadRow (approved sheets). No literal colours, no unknown tokens (script).

### Spec gaps (continued)
27. What happens to unsent work on sign-out: drawn as kept on the device encrypted and bound to the account (another user signing in on that device neither sees nor sends it; it sends when its owner signs in again), or deleted after a second question; the spec only names «the sign-out warning».
28. A failed expense photo: drawn as never blocking the expense; the photo can be attached later from the expense line; OD-196 does not say.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 23 | «أرسلها ثم اخرج»: wait for sending, then sign out by itself | Shared reception devices: staff leave quickly; avoids data left behind | client only | ~40 | A-07-15 |

### Owner review
Approved 2026-12-16: gaps 27–28 and improvement 23 kept as drawn; the device-key binding and clean-up of kept drafts is decided in A-07-15's plan.

## What is drawn: «القوائم السريرية» (checkpoint 3, screen 3 of 3, admin web)
Boards: `A07ClinicalLists` (desktop with the state panel) and `A07ClinicalListsPhone`, on the Proposals page of the admin web screens project, in its own CSS (`a07/a07-admin.css`) over the bundle. A new item «القوائم السريرية» in admin web's frame, for the super admin.
- **Tabs.** «التشخيصات», «مواد الحساسية», «عبارات شفاء», «مجالات العلامات»: every platform list the doctors see, one page.
- **The list's state.** A badge «مفعّلة: 2026.1» or «مخفية في العيادات»; while hidden, a callout says doctors write free text and use their favourites.
- **Versions.** Newest first: the version, the count, a state badge (تنتظر المراجعة, مراجَعة, مفعّلة, سابقة) with an icon, the source («ICD-10 2019 (WHO) · الأسماء العربية من فريق شفاء») and the review line (who, date). Actions: «سجّل المراجعة», «فعّلها للعيادات», «ما تغيّر», «تصفّح».
- **Review dialog.** Reviewer, date and a note, saved with the version (CLN-37 review metadata).
- **Enable and hide.** An alert dialog with the effect and a required reason of 10+ characters; hiding refuses a short reason; enabled shows a toast. Saved diagnoses keep their version.
- **States (panel).** None enabled, pending review, recording the review, reviewed, the enable question, enabled, what changed, a newer version enabled, hide (reason refused), common allergens list, loading, error.

### Design system check
Real components: Avatar, Badge (success, brand, warning, neutral, each with an icon), Button, Callout, EmptyState, Skeleton, Input, DatePicker, Textarea, Toast. Frame, rows, tabs and dialogs from tokens in `a07/a07-admin.css`. No literal colours, no unknown tokens (script).

### Spec gaps (continued)
29. Where the platform's clinical lists are managed: the spec names the admin screen but not its place; drawn as a new item «القوائم السريرية» in admin web's frame, one page with a tab per list (diagnoses, common allergens, Shifa phrases, vital ranges defaults).
30. Versions: drawn as versions shipped in code with their review metadata, enabled from here with a reason (audited), one version live for every clinic at a time, an older version kept for diagnoses already saved with it, and hiding the list as a kill switch back to free text. The spec has review metadata and enable, but neither the one-live-version rule nor hiding.

### Improvements (continued)
| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 24 | «ما تغيّر» between two versions: added, renamed, removed, with an example of each | Clinical advisor review is faster on a diff than on 300 rows | a diff computed from the two versions in code | ~80 | A-07-04 |

### Owner review
Approved 2026-12-16: gaps 29–30 and improvement 24 kept as drawn. Checkpoint 3 closed.

## Checkpoint 4 (2026-12-16)
- **Contract:** [A-07-screen-contract.md](../specs/clinical/A-07-screen-contract.md): every screen and state of the three checkpoints with route, fields, errors, access and owning slice; the upload protocol in six steps; realtime; ten points on the existing API (A-03 merge and reads, A-04 booking, A-05 queue moves and «دوري», A-06 invoice lines and expense photo, settings, `/platform`).
- **Spec:** criteria 30–64 added (gaps 1–30 and improvements 1–24 as approved, the components, the template package, privacy of the routes); criteria 25, 27 and the admin screen line point to them.
- **Re-plan:** fifteen slices kept; estimates raised by the kept improvements (A-07-02 ~4,500, 03 ~3,800, 04 ~4,400, 05 ~4,200, 06 ~3,900, 07 ~3,800, 08 ~4,400, 09 ~3,400, 10 ~3,900, 11 ~4,400, 12 ~4,300, 13 ~3,900, 14 ~4,300, 15 ~4,300); those above the budget get two or three checkpoints. The platform clinical lists framework moves into A-07-04 for all four lists; the person-level «عباراتي» table is a security-review point of A-07-06.
- **Owner review:** approved 2026-12-16: the fifteen slices as re-estimated, and OD-238 (one shared template package, the server authoritative).

## Research (before drawing, ADR-0053)
Repository: `docs/domain/clinical-records.md` (CLN-01 to CLN-38), [RN-11 §4], [RN-08 §1, §9], [RN-04 §2, §6], the spec and OD-226 to OD-236. What it gives the drawings:
- **Faster than paper or it is abandoned.** EHRs take about half of clinic time; a Syrian doctor seeing many patients per shift rejects anything slower than handwriting, so the note, the diagnosis and the follow-up must each be one or two taps from the visit screen [RN-11 §4], [RN-08 §1].
- **Delegation.** The secretary or assistant enters the reason for visit and the vitals; the doctor adds only clinical content [RN-11 §4]. Hence vitals from the queue card and a chief complaint that may arrive pre-filled.
- **One-screen history.** Last visits, diagnoses, current medications, allergies and attachments on one screen beside the note [RN-11 §4].
- **Templates with quick-pick chips and free text** per section; a "normal by default" macro for the examination because speed beats completeness [RN-11 §4], [RN-08 §2].
- **Laterality as its own field**, never encoded in the code (WHO ICD-10 has no US laterality digits) [RN-08 §9].
- **Signed is immutable**: a final composition is not altered, later work goes into a new linked entry (`relatesTo: appends`) [RN-04 §1]; `url|version` pinned in every response, `linkId` stable [RN-04 §2].

Own research (2026-12-16, web only):
- **Copy forward is useful and risky.** In UCSF notes 46% of text was copied and 36% imported, only 18% typed [Healthcare IT News on JAMA IM](https://www.healthcareitnews.com/news/ehrs-are-overflowing-copy-and-paste-records-jama-study-shows); at Penn 54.2% of note text was duplicated by 2020 and the fix is system-level [AMA](https://www.ama-assn.org/practice-management/digital-health/half-words-clinical-notes-copied-pasted-prior-visits); copied text propagates errors and missed findings [PMC5373750](https://pmc.ncbi.nlm.nih.gov/articles/PMC5373750); Geisinger requires copied text to show its original author and date. Used for «نفس الزيارة السابقة»: per section only, the copied text is marked with its source visit, doctor and date until edited, and never copies vitals or diagnoses.
- **Phrases.** Across 215,207 US ambulatory physicians, how note tools are combined drives note time and after-hours work [PMC12118348](https://pmc.ncbi.nlm.nih.gov/articles/PMC12118348); autotext adoption cuts resident documentation time, heavier use adds no more [PMC10110827](https://pmc.ncbi.nlm.nih.gov/articles/PMC10110827/); optimised templates shortened notes and reduced copy-forward [PubMed 38882418](https://pubmed.ncbi.nlm.nih.gov/38882418/). Used for: a few platform phrases per section as chips, «عباراتي» first, no deep nesting.
- **Alerts.** Drug-allergy alerts are overridden ~91% of the time and two-thirds are for non-life-threatening reactions [PMC6881214](https://pmc.ncbi.nlm.nih.gov/articles/PMC6881214); fatigue lies in alerts being interruptive and non-critical [PMC6938713](https://pmc.ncbi.nlm.nih.gov/articles/PMC6938713); a persistent banner that never demands a response is the studied alternative [Thieme ACI](https://www.thieme-connect.de/products/ejournals/html/10.1055/s-0039-1700869). Used for: alert chips in the header, always visible, never a pop-up; severity by icon and word, not colour alone.
- **Allergies.** «لا حساسية معروفة» one click beside the search; free-text allergens marked as such [Wolters Kluwer](https://www.wolterskluwer.com/en/expert-insights/optimizing-ehr-drug-allergy-screening-concepts-entry-options-and-picklists). Used in checkpoint 2's history editor; the visit header distinguishes «لا حساسية معروفة» from «لم تُسجَّل الحساسية».
- **Addenda.** The original stays visible and is never overwritten; each addendum carries its own date, author and reason and is labelled as what it is (correction, late entry) [Noridian](https://med.noridianmedicare.com/web/jeb/article-detail/-/view/10525/documentation-guidelines-for-amended-medical-records), [MedPro](https://resource.medpro.com/EHR-amendments), [CMS PIM §3.3.2.5](https://cms.gov/regulations-and-guidance/guidance/transmittals/downloads/r442pi.pdf); a late entry includes its reason [UW Dental](https://dental.washington.edu/compliance/amendment-policy-electronic-health-record/). Matches criterion 20's reasons.
- **Diagnosis entry.** Search-first in a free-text field ranked by relevance; patient's previous diagnoses and personal favourites before the catalogue [PMC5977598](https://pmc.ncbi.nlm.nih.gov/articles/PMC5977598), [PMC4420016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4420016/); physicians fall back to free text when mapping is unknown [AAFP FPM](https://www.aafp.org/pubs/fpm/issues/2017/0500/p21.html). WHO publishes ICD-11 in Arabic; no official WHO Arabic ICD-10 edition was found [WHO ICD](https://www.who.int/standards/classifications/classification-of-diseases), [EMRO Global Arabic Programme](https://www.emro.who.int/entity/global-arabic-programme/), which confirms our own Arabic names with review metadata (CLN-37).
- **Vitals.** Out-of-range shown by font and a symbol, not colour alone [VUMC eStar](https://news.vumc.org/2023/03/03/estar-adult-vital-sign-parameter-changes-now-in-effect/); ranges configured by age [athenahealth](https://help.athenahealth.com/Ohelp/Content/C_Configure_Vitals_Reference_Ranges_PH.htm); low and high told apart, red-green users struggle with colour-only flags [Office EMR](https://officeemr.knowledgeowl.com/help/pdfexport/id/65d36273b204116208685924). Paediatric ranges differ between PALS and Harriet Lane tables [U Calgary](https://papers.ucalgary.ca/paediatrics//assets/normal-pediatric-vital-signs.pdf), so the platform defaults need the clinical advisor's sign-off (CLN-37) and the drawings use placeholders marked as such. Used for `A07Vitals`: «مرتفع ↑» and «منخفض ↓» as words with an arrow.
- **Upload.** Resume by asking the server's offset and sending the rest [tus 1.0](https://tus.io/protocols/resumable-upload); the IETF draft names pauses on network change as a goal and sends one request at a time [draft-ietf-httpbis-resumable-upload-14](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-14). Used for the upload protocol in the contract and the upload row's states.
- **Offline drafts.** Write to the device first, then send; per-record states «saving locally / syncing / synced / failed with retry»; an explicit "saved on this device" banner; never fail silently; manual resolution for high-stakes text [LogRocket](https://blog.logrocket.com/offline-first-frontend-apps-2025-indexeddb-sqlite/), [DEV: merge without lying](https://dev.to/crisiscoresystems/sync-conflict-handling-in-offline-first-pwas-how-to-merge-without-lying-to-the-user-59i3), [Figma autosave](https://www.figma.com/blog/behind-the-feature-autosave/). Matches criteria 7 and 27: the conflict shows both texts, nothing is merged silently.
- Thin, decided by drawing: how Syrian doctors write notes today (paper card, Arabic or English mix); which platform phrases to seed (clinical advisor, CLN-37); paediatric range values.

## Evidence
- `verify` (full): docs-only change; CI runs the checks
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Done at checkpoint 4; the count and OD-238 are approved. Next: A-07-10 (components) beside the API slices, then A-07-02. The canvases belong to the owner's second account: every read asks for approval, so batch reads in one `read_shared_artifact` call with `files`. Proposals boards: clinic web rows from y 132000 to about 173200; admin web `A07ClinicalLists` at the top of its Proposals page.
