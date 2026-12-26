# Spec A-08: prescriptions, medical reports, printing and clinic branding

Status: Approved by the owner 2026-12-23; amended by A-08-01's drawings 2026-12-23 (criteria 6, 31, 38–58) · Date: 2026-12-23 · Risk tier: T0 (patient clinical data, immutability of issued documents, tenancy/RLS, permissions, migrations, file storage, audit) · Owner: product owner
Builds on [A-07](A-07-visit-and-clinical-record.md), [A-03](../patients/A-03-patients.md), [A-06](../billing/A-06-billing-three-currencies.md) and [A-02](../platform/A-02-settings-entitlements-console.md). Domain: [clinical-records](../../domain/clinical-records.md), [platform-and-configuration](../../domain/platform-and-configuration.md) §6. Decisions: ADR-0009, ADR-0021, ADR-0034, ADR-0046, ADR-0047, ADR-0053, ADR-0054; OD-10, OD-20, OD-39, OD-144, OD-226, OD-260 to OD-263. One spec, as A-07 (OD-226); `/slice-plan` splits it.

## Goal
The patient leaves the room with a clear printed prescription on the clinic's own letterhead. The doctor builds it in seconds from a drug list, favourites, a saved template or the last prescription, with the allergy and pregnancy banner in view and a warning when a drug meets a recorded allergy. One «باقة خطة» fills diagnosis, prescription, advice and follow-up together. Sick leaves, medical reports and referral letters fill themselves from the chart and, once issued, never change. The owner sets logo, letterhead and layout once, and every print follows.

Requirements: CLN-01 and CLN-12 (current medications from prescriptions), CLN-03 (prescriptions and reports in the timeline), CLN-16 to CLN-19, CLN-20 (issued state only; the app is A-11), CLN-21 to CLN-23, CLN-27, CLN-37, CLN-38, PLT-05 (stamp and signature per clinic), PLT-15 (drug catalogue, report templates), PLT-32 (custom fields in print, OD-144), PLT-37, PLT-38, PLT-47.

## User stories
- Doctor → in Reem's visit → «وصفة» → types «باراسي» → «Paracetamol 500 mg مضغوطات» → «حبة · 3 مرات يومياً · بعد الطعام · 5 أيام» → «إصدار وطباعة» → A5 on the clinic's letterhead.
- Doctor → adds amoxicillin → «حساسية مسجّلة: بنسلين» → removes it, or writes why and continues.
- Doctor → applies the bundle «التهاب بلعوم» → diagnosis, three drugs, advice and «متابعة بعد أسبوع» are filled for review.
- Doctor → «إجازة مرضية» → three days from today → issues no. 2026-000123; next day a wrong date → «إلغاء وإصدار بديل» → a new number that names the old one.
- Receptionist with the print right → «أوراق اليوم» → prints Reem's prescription without opening her clinical record.
- Owner → «هوية العيادة والطباعة» → uploads the logo → sees the A5 and A4 sample change → saves.

## Acceptance criteria
Drug catalogue (CLN-16, CLN-37; OD-10)
1. The platform's drug list is versioned in code and holds about 400 common medicines: generic name in Latin and Arabic, strength, form, route, our own drug group, optional trade names, and an optional «يحتاج وصفة خاصة» mark. Its starting point is the Ministry of Health's national list (tenth edition); entries are our own wording. No ATC codes: their owner does not allow commercial distribution.
2. The list is managed in admin web's «القوائم السريرية» with A-07's rules (criteria 60, 61): hidden from clinics until its review by a named pharmacist or doctor is recorded and it is enabled. Platform prescription templates and suggested report wording are lists of the same kind.
3. A doctor adds a clinic drug (name, strength, form, optional trade name and group) or types a free-text line. Clinic drugs are the clinic's only, usable from the first day, edited and archived by the owner or the doctor who added them, never deleted. A same-name, strength and form duplicate is refused (409 `duplicate_drug`).
4. Search matches Arabic and Latin generic and trade names, tolerates Arabic variants (ADR-0034) and lists the doctor's favourites first, then recent, clinic and platform drugs, each marked with its source.

Prescription (CLN-16 to CLN-19)
5. A prescription belongs to one visit and its doctor. A visit may have several. Each has 1–15 lines and an optional general advice text (≤ 500 characters).
6. A line has the drug (name, strength, form as printed), dose (exact decimal and unit), frequency (1–6 times daily, every N hours or once; «عند اللزوم» is added to a frequency, never instead of one), timing (before, with or after food, at bedtime, none), duration (days, weeks, months or ongoing), an optional quantity and a note (≤ 200 characters). The Arabic instruction is composed by one tested function from these fields. A free-text line needs a name and an instruction.
7. Lines come from search, favourites, a named template «قالب وصفة», a bundle, or «آخر وصفة» (the chart's last issued one). Copied lines are drafts to review: every allergy check runs again and archived drugs are marked. A doctor saves the current lines as a template (≤ 100 per doctor).
8. States: draft «مسودة», issued «صادرة», cancelled «ملغاة». A draft saves itself with a version; a stale save answers 409 `stale` and loses no typed line. Only the visit's doctor writes and issues.
9. **Issuing** (OD-260) is the doctor's own act, separate from signing the visit. It needs the network, gives a number (criterion 21), freezes lines, patient, doctor and clinic data as printed, and locks the prescription: any later write answers 409 `document_issued`.
10. An issued prescription is corrected by «إلغاء» with a reason, optionally with «إصدار بديل» that starts from its lines and names it. This stays possible after the visit is signed; otherwise a signed visit takes no new prescription (409 `visit_signed`) and the doctor opens a new visit.
11. Signing a visit that has a draft prescription asks to issue or discard it; the server refuses signing until one is done (409 `draft_prescription`).
12. On issue the doctor may tick lines to add to «الأدوية الحالية»; the history item keeps the drug's catalogue or clinic id. An equal active item is updated, not repeated. Cancelling the prescription asks whether to end those items.

Safety (CLN-18)
13. The prescription screen keeps A-07's alert chips in view with all allergies and pregnancy, and shows age and last weight with its date. «لم تُسجَّل الحساسية» is shown as its own state, never as "no allergy".
14. A drug whose name or group matches a recorded active allergy warns, naming both. It includes related groups our reviewed table lists (for example penicillins and cephalosporins, shown as «قد يتشارك»), and single drugs of another group that may share with a recorded family (a sulfonamide allergy and furosemide, «قد يتشارك» too) or substances of one kind the list keeps apart by use (prednisolone and budesonide, bisoprolol and timolol drops); each warns both ways. Every listed substance in the drug's names counts beside its own group: a clinic's «Lansoprazole + Amoxicillin + Clarithromycin» filed under proton-pump inhibitors still meets a penicillin allergy. Continuing needs an acknowledgement with a reason (≤ 200 characters), kept with the line and audited. The server repeats the check at issue against the chart as it is then and answers 409 `allergy_unacknowledged` with the lines.
15. What could not be checked is said: a free-text drug, a drug without a group, a clinic's combination with a substance no listed medicine is named after («Betamethasone + Neomycin»; a strength, form or salt is none), or an allergy that matches no known agent shows «لم تُفحص تلقائياً». The agent is free text and may name several («بنسلين وسلفا»): each is compared, and the check says nothing was found only when every word of it was understood («ومشتقاته», «مجموعة», «عائلة» and «مركبات» only right beside an agent whose whole family is one drug group of the list: «مشتقات البنسلين»; not «مركبات السلفا» or the name of a group made by use, whose relatives sit in other groups); otherwise the text is shown as not fully compared, with every recorded allergy named for a check by hand, and is said again before issuing. While the drug list or allergen list is hidden the screen says the check compares names only.
16. The same drug twice on one prescription warns and does not block. Drug interactions, dose limits and dose calculation are not offered, and the screen never implies they were checked.

Bundles (CLN-23)
17. «باقة خطة» holds any of: diagnoses, prescription lines, advice for the plan section, follow-up interval. A doctor creates one from the current visit or from scratch (≤ 100), and may share it with the clinic's doctors; others use or copy a shared one, only its owner edits it.
18. Applying shows what will be added, with a tick per part. It appends and never overwrites text, skips diagnoses already there, creates prescription lines as a draft, runs criterion 14, and prefills the follow-up without booking it. It writes in one transaction to a draft visit only.

Medical reports (CLN-21, CLN-22)
19. Types: sick leave «إجازة مرضية», medical report «تقرير طبي», referral letter «رسالة إحالة»; packs add more later through the same template engine (`url|version`, A-07 criterion 5). A doctor starts one from a visit or the chart; doctors who may view the chart may write one.
20. Fields fill from the chart and stay editable until issue:
    - sick leave: start day, number of days (1–365, end day computed inclusive), optional employer, optional reason;
    - medical report: addressed to, history, findings, diagnoses, recommendation, taken from the visit sections the doctor picks;
    - referral: to whom, reason, summary, current medications, allergies.
    The diagnosis is printed on a sick leave only when the doctor ticks it (off by default). A sick leave starting before its issue day warns the doctor; the issue date is always the real one and printed. Recommended, waiting for the owner (OD-320): a diagnosis marked «انتهى في هذه الزيارة» is not offered as a current one.
21. Issuing gives a number per clinic, type and year (`2026-000123`), never reused, two issues at once getting two numbers, and freezes the content with the template and layout versions. Cancelling needs a reason; the document stays readable, marked «ملغى». «إصدار بديل» creates a new number that prints «بديل عن رقم …».
22. Every issued prescription and report is kept as a PDF, encrypted as A-07's files (ADR-0054), with its SHA-256. If the PDF service is down, issuing and browser printing still work, the PDF is made later from the frozen content, and the screen says «النسخة المحفوظة قيد الإنشاء». Later changes of chart, branding or template never change an issued document.

Printing (CLN-19, PLT-38; ADR-0034)
23. One template set serves browser print and server PDF: Vazirmatn, Western digits, Latin drug names isolated left-to-right, dates day/month/year. Prescriptions print on A5 (default) or A4, reports on A4. Long documents repeat the header and patient line and print «صفحة X من Y»; a drug line never splits across pages.
24. A prescription shows: letterhead, doctor (name, printed specialty, optional licence or syndicate number), patient name, age, sex, file number, date, number, optional diagnosis (off by default; never one that ended in the visit, OD-320), lines, advice, and the signature and stamp as chosen at issue (criterion 30). It never prints the allergy acknowledgement, the patient's phone or prices.
25. The first print is the original. A later one prints «نسخة» with its time, except within 10 minutes of the first by the same member (paper jam). Cancelled documents print only with the «ملغاة» mark. Every print is audited; a preview is not a print.
26. **Reception** (OD-261): members with the sensitive key `clinical.documents.print` (off by default for receptionists) get «أوراق اليوم»: documents issued today in their active branch (and those of earlier days still to be taken back, criterion 56), with patient, doctor, type and printed state, not the content. They print from it and reach nothing else clinical.
27. «ورقة وصفة فارغة» prints the letterhead with a doctor's name and blank lines, as the paper fallback for outages. It carries no patient data and no signature or stamp image.

Clinic branding (PLT-37, PLT-38, PLT-05)
28. The owner sets in «هوية العيادة والطباعة»: logo (PNG, JPEG or WebP, ≤ 2 MB; no SVG), printed clinic name, a second line, footer text, and which branch address and phones appear. A branch may override the second line and footer; address and phones come from the branch.
29. Fixed layout choices per document kind: paper size, logo right, centre or none, header «ترويسة مطبوعة من النظام» or «ورق مطبوع مسبقاً» (leaves 20–60 mm empty at the top and optionally 0–40 mm at the bottom), file number on or off, text size normal or large. No free HTML or CSS. A live sample with synthetic data shows every choice, and «طباعة تجريبية» prints it.
30. **Signature and stamp** (OD-262): when issuing each prescription or report the doctor chooses «توقيع وختم بالصورة» or «مساحة للتوقيع والختم باليد». The dialog opens on the doctor's own default from «طباعتي», which is the hand space until they change it. The image choice needs the doctor's uploaded signature, with or without a stamp; with none uploaded it is disabled and links to «طباعتي». The choice is frozen with the document, so every reprint looks the same and reception cannot change it. Only the doctor uploads, replaces or removes their images, per clinic (type and size as the logo's); nobody else, the owner included, sees them outside an issued document. They never appear on drafts or on another doctor's documents, and are no longer usable once the doctor leaves the clinic; issued documents keep them.
31. A doctor sets their printed title («د.» or «أ.د.»), specialty and optional number per clinic, and says whether it is a licence or a syndicate number, which is the label printed. The name itself comes from the team record and is not editable here. Until A-11 verifies doctors these are the doctor's own statement; changes are audited.
32. The logo and printed name also appear on A-06's A5 invoice and thermal receipts. Queue tickets stay as they are.
33. A-03 custom fields marked «يظهر في الطباعة» print in the patient block of reports, not on prescriptions. Fields marked sensitive never print, and neither do fields the issuing doctor may not view.

Chart, access and audit
34. The timeline gains prescriptions and reports, filtered by type and doctor; the chart's medications card links an item to its prescription. Each opens read-only with number, state and prints.
35. Opening a document writes one audit row; so does each issue, cancel, print, acknowledgement, branding change and signature change. Rows carry ids, keys and versions, never drug names, diagnoses or report text.
36. Every answer carries `allowed` (A-07 criterion 29). «مرضاي فقط» applies to documents, templates of others and prints from the chart.
37. Issuing is idempotent by `commandId`: a repeated request returns the same document and number.

Amendments from the drawings (A-08-01, approved by the owner 2026-12-23; "ف" and "improvement" numbers are the slice file's)
38. **Place** (ف1): the prescription is its own page, opened from a card in the visit.
39. **Before issue** (ف5): each line needs dose, frequency and duration («باستمرار» counts); timing, quantity and note are optional. Lines print in the doctor's order (ف4).
40. **Allergy not recorded** (ف3) is said in the alerts and the check, with «سجّل الحساسية الآن»; issuing is not blocked.
41. **«الفحص التلقائي»** (improvement 1) says what was compared, what was not and what Shifa never checks; a search result already carries the allergy mark (6); ready reasons for an acknowledgement stay editable (3).
42. **Speed**: a favourite keeps the doctor's usual dose (2); the quantity is computed from dose and duration for countable forms and stays editable (4); the visit's follow-up advice can be copied into the prescription's (5); an issued prescription's lines can start a new draft from the viewer (13).
43. **After a print request** (ف6) the screen asks «هل خرجت الورقة؟» and never claims that paper came out; criterion 25's rule for originals and copies is unchanged.
44. **On paper** (7): the number of drugs, a closing line, and «يتبع في الصفحة 2» when it continues.
45. **«قوالبي وباقاتي»** (ف7) is one page in «حسابي»: favourites, templates, bundles, shared by colleagues, Shifa's. Templates and bundles show and sort by times used and last use (8).
46. **A bundle's drug that matches an allergy** (ف8) is left out unless the doctor ticks it, with the allergy written above the tick; ticked, it still needs criterion 14's reason. A whole applied bundle can be undone until something it added is changed or the visit is signed (9).
47. **What a report needs before issue** (ف9): sick leave, start and days; medical report, addressee and one section; referral, addressee, reason and allergies. A referral that omits a recorded allergy warns.
48. **Sick leave** shows and prints the first day after it (10), and an earlier leave that overlaps is named without blocking (11). A referral offers the doctor's recent addressees (12).
49. **Cancelling** (ف10, OD-263): only the doctor who issued a document cancels it. Once that doctor has left the clinic nobody does; another doctor writes a new document.
50. **A cancelled document and its replacement** link to each other; with the reason «مريض آخر» no copied replacement is offered (ف11).
51. **Printing works from the first day** (ف12) with the clinic's name and the branch's address; an empty branch field takes the clinic's text (ف13).
52. **The layout page** prints a measuring sheet for pre-printed paper (14) and shows the sample in black and white (15). The sample uses an invented doctor and patient and never a real signature.
53. **Signature images**: removing one acts at once after a question, and the default returns to the hand space (ف14). The server crops the photo and drops the paper's colour, the doctor may use the original, and a faint one is warned about (16).
54. **Clinic drugs** (ف15) sit in the owner's settings and the doctor's account, one list; a doctor edits and archives only what they added. A new one that is already in Shifa's list is said, not refused (17); one that equals an archived drug offers to restore it.
55. **«أوراق اليوم»** shows patient, file number, type, number, doctor, time and state, never the content or a preview (ف17). A patient's papers can be printed together (18).
56. **A document cancelled after it was printed** appears first to reception as «استردّ الورقة من المريض» (ف16) until someone marks it «استُردّت» (20), whatever day it was issued: a paper of an earlier day is listed with its date, may be marked, and is not printed there. It is asked for during 30 days after the cancel (recommended, waiting for the owner, OD-315; `DOCUMENT_PRINT_RULES.takeBackDays`).
57. **A list's review** records the reviewer's profession, pharmacist or doctor (ف18). The super admin searches a version and filters it by group and by «يحتاج وصفة خاصة» (19).
58. **Hiding the drug list** hides Shifa's templates with it, and they cannot be enabled before it (ف19).

## Edge cases
- The doctor leaves the clinic: issued documents stay and may be reprinted; their drafts can be discarded by nobody else and issued by nobody.
- Merged charts (A-03): documents move to the kept chart and keep the name and file number printed at issue.
- An allergy recorded after a draft was written: caught at issue (criterion 14). After issue: the chart shows it, the document does not change.
- Patient age unknown or estimated: «تقريباً» is printed beside the age.
- Two tabs issue the same draft: the second gets the issued document back.
- A trade name in Turkish or Latin letters is printed as typed, isolated.
- A drug withdrawn in a new list version: old documents keep it; templates and favourites that use it are marked.

## Offline
Drafting keeps typed lines on the device in A-07-16's visit draft store: favourites, recent drugs and free text work on a visit already open; the allergy check uses the alerts loaded with it and runs again on the server. Issuing, printing a stored document, reports, bundles, templates and branding need the network and say «يحتاج اتصالًا». Criterion 27's blank sheet is the fallback.

## Permissions
| Key | Grants | Default roles |
|---|---|---|
| `clinical.notes.view` (exists, sensitive) | read documents in the chart | doctor, assistant (owner by toggle) |
| `clinical.notes.write` (exists) | write, issue and cancel own prescriptions and reports; templates, bundles, clinic drugs, own signature | doctor |
| `clinical.documents.print` (new, sensitive) | print issued documents; «أوراق اليوم» without reading the chart | doctor, assistant (receptionist by toggle, OD-261) |
| `clinical.setup.manage` (exists) | manage clinic drugs | owner |
| `clinic.settings.manage` (exists) | branding and print layout | owner |
Support sessions read documents, marked and audited (OD-245); they never print, issue or see a signature image on its own.

## Money, abuse and privacy
- No money in A-08; a report's fee is a service on the invoice as today.
- Every new table is tenant-scoped with FORCE RLS and an isolation case; the platform lists are global and read-only to clinics.
- Drug names, diagnoses, report text and patient names never reach logs, telemetry, errors, realtime signals, URLs, PDF metadata or suggested file names. Searches send text in a POST body.
- The PDF service is internal only, stores nothing, takes no URL from a client and loads only uploaded files (ADR-0034). Text is escaped in HTML and CSS; images are decoded and re-encoded by the server before use.
- Signature and stamp images are the abuse risk: criterion 30, encrypted storage, audited use.
- Issuing, printing and PDF downloads are rate-limited per member. Synthetic data only (ADR-0023).

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | Unit tests of the list (unique ids, frozen published versions, a group for each entry); API tests: hidden until enabled, clinic drug rules, duplicate; search golden set in Arabic and Latin |
| 5–8 | Unit tests of the instruction function (every frequency, timing, duration, Arabic number forms); API tests of limits, copy sources, states, 409 `stale` |
| 9–12, 37 | API tests: issue before signing, every write after issue refused by the API and by a database guard, cancel and replace after signing, signing with a draft refused, medications added once, a repeat gives one number |
| 13–16 | Table-driven tests of name, group and related-group matches with Arabic variants; API test: an allergy added after drafting stops the issue; browser test of the warning and of «لم تُفحص تلقائياً» |
| 17–18 | API tests: sharing and ownership, partial apply, append without overwriting, rollback on failure |
| 19–22 | API tests: each type's prefill, inclusive end day over month ends, parallel numbering, cancel and replace; storage test: PDF encrypted and its hash stable after branding and template changes; issue works with the PDF service stopped |
| 23–25, 27 | Golden PDFs at A5 and A4 (short, 15 lines, long Latin names, two pages, copy, cancelled, pre-printed paper, blank sheet); browser print against PDF parity; text checks; API tests of the copy rule |
| 26, 34–36 | Route permission matrix; API tests: reception's list holds no clinical field, only today and the active branch; `allowed`; one audit row per act; leak test; isolation cases |
| 28–33 | API tests: file types by content, layout limits, signature access by owner, other doctor and support refused; both signature choices, the image choice refused without an image, a reprint keeping the choice; goldens per layout choice; custom fields sensitive and not |
| 38–58 | With the criterion they extend, in the slice the contract names: API tests of what a line and each report needs, undo of a bundle, who may cancel, hiding two lists, reviewer's profession, recovered papers; goldens of the closing line and measuring sheet; image tests of cropping and faint ink; browser tests of the rest |
| Offline | Browser test: lines typed offline survive a reload, are sent on reconnect and checked again; issue disabled |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (prescription with an allergy warning → issue → print; sick leave → cancel and replace; reception prints from «أوراق اليوم») |
| Paper | Owner's run on a real A5 and A4 printer before the pilot, with OD-39's printer run |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark; desktop and 10-inch tablet, phone where named.
Doctor:
- **Prescription** in the visit (phone too): alerts, lines, drug search, line editor, advice, sources (favourites, templates, last, bundle). States: empty, draft saving and saved, list hidden, allergy warning, unchecked, stale, offline, issued, cancelled, no permission, error.
- **Issue dialog**: preview, signature and stamp by image or by hand (no image uploaded yet), add to current medications, issue, issue and print; refused for an allergy; printing unavailable.
- **Templates, favourites and bundles** «قوالبي وباقاتي»: list, editor, shared by others, empty, limit reached; **apply bundle** with a tick per part.
- **Report** editor per type with live preview; states: draft, date warning, issued, cancelled, replaced.
- **«طباعتي»** in My account: title, specialty, licence number, signature and stamp images, the default choice, with a sample.
Chart: timeline rows and a **document viewer** (issued, cancelled, copy being created, error); reprint, cancel, replace.
Reception: **«أوراق اليوم»**: list, empty, printed, loading, error, no permission.
Owner: **«هوية العيادة والطباعة»**: branding, layout per document kind, branch overrides, live sample, test print; **«أدوية العيادة»**: list, add, edit, archive.
Admin web: **«القوائم السريرية»** gains drugs, prescription templates and report wording.
Print sheets: prescription A5 and A4, three reports A4, blank sheet, and the logo on A-06's prints.
Components (approved at A-08-01, each with every state): PrescriptionLine, DocumentPreview (the layout sample too), ImageUploadField. Screen-to-API contract: [A-08-screen-contract.md](A-08-screen-contract.md).

## Out of scope
Release to the patient app and the prescription on the phone (A-11, OD-14); sending documents by WhatsApp (A-09); brand colours and the public page (A-11); consent forms and specialty templates, seeds and procedure lines in bundles (Phases B, C); drug interactions, dose limits and paediatric dose calculation; lab and radiology requests; dispensing, stock and prices of drugs; QR verification of documents; electronic signature with legal force; a template or layout editor; English or Turkish documents (OD-16); ATC codes.

## Open questions
None.

## Sources
[RN-04 §3], [RN-08 §9, §10], [RN-16 §11]; spike [S3](../../spikes/s3-arabic-output.md). Read 2026-12-23: Ministry of Health, [medicine lists](https://moh.gov.sy/medicine_lists) (tenth edition of the national list, PDF; no trade-name register found there); WHO Collaborating Centre, [ATC copyright](https://atcddd.fhi.no/copyright_disclaimer/). No Syrian text setting a prescription's required fields was found; one fund's rules ask for the patient's name, date, doctor's signature and specialty, the condition and the Medical Syndicate's emblem ([Teachers' Syndicate](https://teachsyn.sy/funds/social-solidarity-fund/)), so clinics that need the emblem use their pre-printed paper (criterion 29).
