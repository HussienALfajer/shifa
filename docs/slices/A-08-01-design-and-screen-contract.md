# A-08-01 Design slice: every A-08 screen, the print sheets and the screen-to-API contract

Status: In progress · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-08-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), section "Screens" (all of it), criteria 1–37 as seen on screen · Requirements: CLN-01, CLN-03, CLN-12, CLN-16 to CLN-23, CLN-27, CLN-37, CLN-38, PLT-05, PLT-15, PLT-32, PLT-37, PLT-38, PLT-47 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, ADR-0056, OD-10, OD-80, OD-260 to OD-262

First slice of A-08: nothing of A-08 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-08 screen in Play, keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-08-02 to A-08-09 build and A-08-11 to A-08-16 draw from.

## Plan
**Research first** (ADR-0053): [RN-04 §3], [RN-08 §9, §10], [RN-11], [RN-16 §11], spike S3, then Claude's own where it is thin (prescription writers and their line entry, allergy warnings and override reasons, order sets, sick-leave forms, letterhead settings, print lists at reception), cited in this file.

Every board as in A-07-01: the Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components; `--shifa-*` tokens only; Arabic RTL, light and dark; desktop 1440, tablet 1024, phone 390 where the spec names it; Western digits; synthetic names only; every state reachable from the state panel; checked for literal colours and unknown tokens, then by the `critic` agent, before showing. Page "Proposals" of "Shifa Screens · Clinic web" below the A-07 rows; the admin screen on "Shifa Screens · Admin web".

Scenario: the A-07 clinic «مجمع النجار الطبي», ريم أحمد with her penicillin allergy; paracetamol, then amoxicillin with the warning; the bundle «التهاب بلعوم»; a sick leave cancelled and replaced; reception printing from «أوراق اليوم».

### Checkpoint 1 — the prescription (owner approval)
`A08Prescription` (lines, search, line editor, sources, warning, unchecked, list hidden, stale, offline, issued, cancelled, no permission, error), `A08Issue` (preview, signature and stamp or hand space, medications, refused, printing unavailable), and the print sheets `A08Sheets` (prescription A5 and A4, copy, cancelled, blank sheet).

### Checkpoint 2 — templates, bundles, reports and the chart (owner approval)
`A08Templates` «قوالبي وباقاتي» with the apply dialog, `A08Report` (three types, live preview, date warning, issued, cancelled, replaced) with the three A4 sheets, `A08Documents` (timeline rows, the viewer, reprint, cancel, replace).

### Checkpoint 3 — owner, doctor's settings, reception and super admin (owner approval)
`A08Branding` «هوية العيادة والطباعة», `A08MyPrint` «طباعتي», `A08ClinicDrugs` «أدوية العيادة», `A08Today` «أوراق اليوم», the logo on A-06's prints; admin web `A08ClinicalLists`.

### Analysis (all checkpoints)
1. **Contract** `docs/specs/clinical/A-08-screen-contract.md` in the A-07 form: each screen and state → route, fields, every error and what the screen does, `allowed`, permission, owning slice.
2. **Existing API met by these screens** (A-07 visit, timeline, history, lists and files; A-06 prints; team toggles): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once with source, lines and slice; kept ones become criteria from 38.
4. **Missing components** on their own sheets with every state (expected: prescription line, document preview, image upload field, layout sample).

### Checkpoint 4 — re-plan
A-08-02 to A-08-16 re-estimated with the contract and the kept improvements; the owner approves the final count before A-08-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,900 in the repository.

## Stopped at
Checkpoint 1: screen 1 «الوصفة» approved by the owner 2026-12-23 with improvements 1–6 and gap answers ف1–ف5. Shown and waiting: «إصدار الوصفة» and the sheets (ف6, improvement 7). Checkpoint 2 is drawn, reviewed by the critic and on the canvas; shown one screen at a time after screen 2. In progress: checkpoint 3 drawings.

## What is drawn: checkpoint 1
Page "Proposals" of "Shifa Screens · Clinic web", below the A-07 rows: `A08Prescription` and `A08Issue` (desktop, tablet, phone), `A08Sheets`, and two sources they mount, `A08IssueDialog` and `A08Paper`. The prescription works in Play: search, add, edit, reorder, acknowledge, undo and issue.

Spec gaps answered on the drawing (amber «ف»); approved answers become criteria from 38 or amend the criterion named:

| # | Gap | Answer drawn | Touches |
|---|---|---|---|
| ف1 | Where the prescription sits | Its own page from a card in the visit; phone, tablet and desktop alike | A-08-11 |
| ف2 | "When needed" had no limit | It is added to a frequency, not chosen instead of one: «عند اللزوم، حتى 3 مرات يوميًا», «كل 6 ساعات عند اللزوم» | Amends criterion 6; A-08-04 |
| ف3 | Allergy not recorded | Said in the alerts and in the check, with «سجّل الحساسية الآن»; issuing is not blocked | Criterion 13; A-08-11 |
| ف4 | Order of lines | Printed in the order the doctor sets | A-08-04, A-08-11 |
| ف5 | What a line needs before issue | Dose, frequency and duration («باستمرار» counts); timing, quantity and note stay optional | A-08-04, A-08-05 |
| ف6 | A browser does not know whether paper came out | After issue: «هل خرجت الورقة؟»; the first print request is the original, repeats within 10 minutes stay originals (criterion 25) | A-08-07, A-08-12 |

Improvements (blue numbers), each the owner keeps or drops:

| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 1 | «الفحص التلقائي»: what was compared, what was not, and what Shifa never checks | Criteria 15, 16; [allergy override studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC6842679) | none in the API | ~80 | A-08-11 |
| 2 | A favourite keeps the doctor's usual dose | [Order sets](https://pmc.ncbi.nlm.nih.gov/articles/PMC3078654); speed [RN-11] | dose fields on a favourite | ~90 | A-08-02, A-08-11 |
| 3 | Ready reasons for an acknowledgement, still editable | [Override reasons repeat](https://pmc.ncbi.nlm.nih.gov/articles/PMC11740751) | none (text) | ~40 | A-08-11 |
| 4 | Quantity computed from dose and duration for countable forms | [Indication-based prescribing](https://pmc.ncbi.nlm.nih.gov/articles/PMC6930842) | one tested function | ~40 | A-08-04, A-08-11 |
| 5 | Copy the visit's follow-up advice into the prescription's | Claude's own | none | ~20 | A-08-11 |
| 6 | The allergy mark already in search results | Same allergy studies | a mark per result | ~40 | A-08-04, A-08-11 |
| 7 | Number of drugs and a closing line on paper, «يتبع في الصفحة 2» | Critic: a line added by hand | print template only | ~20 | A-08-06 |

The research links rest on search summaries; the papers were not read in full. No study of favourites was found.

Not drawn as components of this canvas's bundle, which predates A-07-10: alert chips and upload rows use the approved A-07 look. New components for their own sheets: PrescriptionLine, and the paper preview.

## What is drawn: checkpoint 2
Same page, below checkpoint 1: `A08Templates`, `A08ApplyBundle`, `A08Report` and `A08Documents` (desktop, tablet, phone), `A08ReportSheets`, and the source `A08ReportPaper`. Lists, editors, ticks, live A4 preview, issue, cancel and replace work in Play.

| # | Gap | Answer drawn | Touches |
|---|---|---|---|
| ف7 | Where templates and bundles are kept | One page «قوالبي وباقاتي» in «حسابي», beside «عباراتي»: favourites, templates, bundles, shared by colleagues, Shifa's | A-08-14 |
| ف8 | A bundle holding a drug that matches an allergy | That drug is left out unless ticked, with the allergy written above the tick; ticked, it still needs its reason before issue | Criterion 18; A-08-09, A-08-14 |
| ف9 | What each report needs before issue | Sick leave: start and days. Report: addressee and one section. Referral: addressee, reason and allergies. A referral that omits a recorded allergy warns | Criteria 20, 21; A-08-08, A-08-13 |
| ف10 | Who cancels | Only the doctor who issued it; when that doctor has left, nobody: a new document is written | Criteria 11, 21; A-08-05, A-08-08, A-08-12 |
| ف11 | Finding the pair after a replacement | The cancelled document and its replacement link to each other; reason «مريض آخر» offers no copied replacement | Criteria 11, 21; A-08-05, A-08-12 |

| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 8 | Times used and last use on templates and bundles, and sorting by them | The approved «عباراتي» | two fields | ~40 | A-08-04, A-08-09, A-08-14 |
| 9 | Undo a whole applied bundle | Critic of checkpoint 1: undo on delete | one route while the draft is untouched | ~60 | A-08-09, A-08-14 |
| 10 | First day after a sick leave, on screen and paper | [Medical Council NSW](https://mcnsw.org.au/node/1027) on exact dates | none | ~15 | A-08-08, A-08-13 |
| 11 | Notice of an earlier leave that overlaps; never blocks | Claude's own | a field in the draft's answer | ~50 | A-08-08, A-08-13 |
| 12 | Recent addressees of a referral | [Referral letters](https://academic.oup.com/fampra/article/37/1/63/5542816); speed [RN-11] | one small list | ~60 | A-08-08, A-08-13 |
| 13 | Copy an issued prescription's lines into a new draft from the viewer | Criterion 9 has the source; this adds the button | none | ~20 | A-08-12 |

Referral sections follow [referral letter studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC2694091/table/t1-0550624): reason and medications are usually present, allergies often missing, so allergies always print. No official Syrian sick-leave form or legal length was found. These links also rest on search summaries.

## Evidence
- `verify` (full): —
- Screenshots / recordings: —
- Checkpoint 1 critic (one round, 15 findings), all fixed: doctor and page number missing on pre-printed paper; acknowledged and unchecked lines absent from the issue dialog; alerts not sticky; copy buttons that replaced text; conflict without doses; half capsules; a claim that printing was known; the diagnosis choice; the paper's blank tail; "when needed" without a limit; missing states; Arabic wording; phone preview order; delete without undo; contradicting states. Dropped: none
- Checkpoint 2 critic (one round, 15 findings), all fixed: cancelling opened another document; false text after applying a bundle; allergies could vanish from a referral; medications differed between boards; a replacement reused the cancelled number; chips deleted typed text; "issue only" spoke of a print; copy offered on a cancelled prescription; frozen paper followed today's doctor and file; delete, new and copy opened the wrong item; withdrawn drug not marked; missing states and the doctor filter; weak allergy warning; faint stamp; list layout and touch sizes. Its flows were run again in a browser after the fixes
- Document numbers appeared reversed after Arabic letters; every drawn number is now isolated, and the built screens must isolate them too
- Local renders of every state without errors, unfilled holes or literal colours; the flow search → allergy → acknowledge → issue run in a browser. The canvas viewer itself could not be checked from the session

## Notes for the next session
The drawings live in the owner's account, not in the repository.
