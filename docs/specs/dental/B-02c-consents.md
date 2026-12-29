# Spec B-02c: consents signed at the clinic

Status: Approved (owner, 2026-12-29) · Date: 2026-12-29 · Risk tier: T0 (signed clinical documents, patient data, RLS, permissions) · Owner: product owner
Last third of part B-02 of the [phase map](B-00-phase-map.md), after [B-02a](B-02a-treatments-and-plans.md). Builds on [A-08](../clinical/A-08-prescriptions-reports-printing.md) (issued documents, lists with a review) and [A-07](../clinical/A-07-visit-and-clinical-record.md) (attachments). Used later by B-03, B-06 and B-07. Decisions: OD-341, OD-342, OD-17.

## Goal
Before an extraction, a root canal or an implant the patient reads what will be done and what may go wrong, and signs. What they signed never changes. Without it the dentist is warned, not stopped.

Requirements: DEN-27, CLN-22.

## User stories
- Dentist (طبيب الأسنان) → extraction of 38 → «موافقة» → explains → hands over the tablet → the patient (المريض) signs with a finger.
- Mother (الأم) → signs for her son → her name and relation are on the paper.
- Dentist → «تم اليوم» without a signature → «لا توجد موافقة موقّعة» → goes on → the record keeps it.
- Patient who prefers paper → signs a print → the assistant (المساعد) photographs it.

## Acceptance criteria
Texts (OD-342)
1. Six kinds: general «عامة», extraction «قلع», root canal «سحب عصب», implant «زرع», orthodontics «تقويم», whitening «تبييض». A text has a title, what is done, benefits, risks, alternatives, what happens without it, and the statement to sign.
2. Claude drafts Shifa's six. They are a list of A-08's kind (A-08 2, 57) and stay hidden from clinics until **two** reviews are recorded: a dentist and a Syrian lawyer, each with name, profession and date. A new version needs both again; the reviewed one stays in use until then.
3. A clinic writes its own text of any kind from the first day, by the owner or a dentist. The screen says that Shifa did not review it. A clinic's text, when there is one, is offered first. Texts are versioned and archived, never deleted.
4. Each treatment of B-02a says which kind it needs, or none. Shifa's suggestion: extraction, root canal, implant, orthodontics, whitening. The owner may change it.

Signing
5. The dentist starts a consent from the visit or the plan. It names the patient, the dentist, the treatments, and the teeth by number and in words («الضرس الثامن السفلي الأيسر»), taken from the records and not typed. The dentist may add a line for this patient (≤ 500 characters).
6. The tablet then shows only the text, large, with the clinic's logo; nothing else of Shifa can be reached until the member takes it back with their password. The server locks the whole session meanwhile, so another tab or a typed address opens nothing. Without the network the page waits for it, and the only other way out is signing out. The page can be left without signing.
7. The patient scrolls to the end, and signs with a finger or a pen. An empty or tiny stroke is refused. The name of who signs is written; under 18, or for a patient who cannot sign, a guardian's name and relation, and the reason in the second case.
8. Signing issues a document of A-08: number, frozen text with its version, teeth, dentist, member present, time, signature; a PDF, encrypted, with its hash. Nobody can change it. The signature image is used in that document alone, and no screen offers it for another.
9. **On paper:** the same page prints with empty lines, is signed by hand, and its photo is attached; a member confirms «موقّعة على الورق» with the day. It counts as signed. The clinic is told that a paper signature is the safer one until a lawyer has answered on signatures made on a screen.
10. «رفض المريض» is recorded with an optional reason, and may be signed. A signed consent may be withdrawn, with a day and who recorded it; the document stays, marked «سُحبت الموافقة».

The warning (OD-341)
11. A consent covers the treatments and teeth it names, by the dentist or a colleague of the clinic, until done, withdrawn or too old: 6 months, 12 for an implant, no limit for orthodontics and the general one. Another tooth or another treatment needs its own; one signature may cover several.
12. A treatment that needs a consent and has none shows «دون موافقة» in the plan and the visit. «تم اليوم» asks once: «وقّع الآن» or «متابعة دون موافقة». Going on is always possible, needs no reason, and is kept with the record: who, when. A refusal, a withdrawal or an old signature («وُقّعت قبل أكثر من 6 أشهر») is said in that question in plain words and kept as such, never as if nobody had signed.
13. Signed after the treatment, a consent carries its real time and does not remove what criterion 12 kept.
14. Offline, the question uses what the device knows and says so. Signing on the tablet needs the network; printed empty forms are the fallback.

Who sees it
15. Consents stand on the timeline and in the tooth's history. Printing follows A-08 (`clinical.documents.print`), copies marked. Reception sees neither their text nor whether one is missing: a consent also needs `clinical.notes.view` to be opened or printed, and never appears in «أوراق اليوم».
16. The dentist may send a signed consent to the patient's app, by a press, as other papers (A-11b 23, 25). Nothing is signed in the app: accepting a plan there (B-02a 20) is no consent.

## Edge cases
- The plan changes after signing: the consent keeps what it named; new teeth or treatments show «دون موافقة».
- The wrong patient signed: the dentist cancels it with a reason (A-08 49, 50) and it covers nothing.
- The patient turned 18 since the guardian signed: what is not done asks again.
- The network drops while signing: nothing was issued, the page says so, the strokes are not kept.
- Two charts are merged: consents move, with the name printed at signing.
- No text of the needed kind (Shifa's hidden, none of the clinic's): the warning says so and offers to write one, the general one or paper.

## Permissions
| Who | May |
|---|---|
| Dentist (`clinical.notes.write`) | start, sign with the patient, refuse, withdraw, cancel own, write clinic texts |
| Assistant with `dental.chart.assist` | hand over the tablet, attach the paper, on a consent the dentist started |
| `clinical.notes.view` | read |
| Owner (`clinical.setup.manage`) | clinic texts, which treatment needs which kind |
| Reception, accountant | nothing |
| Support | read, marked and audited; never a signature on its own (A-08) |

## Abuse and privacy
Every table: `tenant_id`, FORCE RLS, isolation case, export with the PDFs. The strokes are kept as an image only, no speed or pressure. Text, teeth, names and reasons never reach logs, URLs, file names or audit rows. Clinic text is plain text, escaped. Audit: started, signed, refused, withdrawn, cancelled, went on without, text changed, printed. Synthetic data only.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–4 | API tests: hidden with no review, with one, shown with two, a new version stays hidden while the reviewed one is still offered; clinic text first |
| 5, 8 | API tests; a database guard refuses change; the hash is the same after the text, the logo and the chart changed; print goldens |
| 6, 7 | Browser journey on a tablet: nothing else can be reached, by back button, reload, new tab or typed address; network lost and back; empty stroke; guardian |
| 9, 10, 13 | API tests of paper, refusal, withdrawal, signing late |
| 11, 12, 14 | Table-driven tests of what a consent covers; API test that done is never refused for a consent; browser test offline |
| 15, 16, Permissions | Route matrix; a test that reception's answers hold nothing of consents; isolation cases |
| Screens | Drawings and contract approved; built screens compared with them |
| Words | Shifa's texts: the two reviews of criterion 2, before any clinic sees them |

## Screens (clinic web; 10-inch tablet first, laptop)
- **The consent**: choosing kind and teeth, preview, no text of this kind.
- **For the patient**: reading, signing, guardian, left, network lost, thanks, taking the tablet back.
- **On paper**: print, attach, confirm. **Refusal** and **withdrawal**.
- **The question at «تم اليوم»**: none, refused, withdrawn, offline.
- **«نصوص الموافقات»** (owner, dentist): Shifa's hidden or shown, clinic's own, editor with preview, versions.
- **Admin web**, in «القوائم السريرية»: the six texts with their two reviews.
- **Viewer** on the timeline: signed, on paper, withdrawn, cancelled.

## Out of scope
Signing from home; texts in Turkish or English; the medical questionnaire (B-03); orthopedic consents (phase C, on the same base); a legal opinion on electronic signatures.

## Decisions taken by Claude
The ages of criterion 11 and one signature for several treatments; no reason asked for going on; paper always beside the screen; the guardian's age limit of 18, as in A-11b (assumed for Syria, for the lawyer to confirm).

## Open questions
None for the owner. Before any clinic sees Shifa's texts: a dentist and a Syrian lawyer must be found (OD-17, OD-343).
