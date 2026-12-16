# A-07-01 Design slice: every A-07 screen and the screen-to-API contract

Status: Planned · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-07-01-design-and-screen-contract`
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
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Start with the research, then checkpoint 1 screen by screen; the decimal field is drawn on its own sheet in checkpoint 1 (vitals need it).
