# B-02-09 API: consents, their texts and the locked tablet

Status: Done · Tier: T0 (signed documents, session lock, patient data) · PR: auto-merge · Branch: the thread's
Specs: [B-02c](../specs/dental/B-02c-consents.md), all criteria · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-09 · Requirements: DEN-27, CLN-22
Needs: B-02-02, B-02-07 (the question at «تم اليوم»).

## Goal
A consent is signed on a locked tablet or on paper, never changes, and its absence is told and kept.

## Plan
1. List `consent_texts` with two reviews by profession; the clinic's own versioned texts; Shifa's six drafts, hidden.
2. Consents: draft, frozen text, signature, document with its hash, paper with its photo, refusal, withdrawal, cancelling; what a consent covers and for how long (`packages/dental-plans`).
3. The session state `with_patient`: the page read by the locked session alone, 423 on every other route but the session's read and signing out, the password to return; the three senders of the clinic web keep their work on 423, in this slice and before the lock.
4. `needs_consent_answer` filled; timeline, tooth history, release, export; nothing to reception.

Tests written first: a note and a tooth queued in another tab arrive after the return; a signature whose answer was lost is found again; an older app's papers with a consent; hidden with no review and with one; clinic text first; the hash after every change around it; every route refused while a patient holds the tablet; the table of what is covered; done is never refused for a consent; reception sees nothing.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `security-reviewer`.

## From B-02-07
- `applied[].consent` is always null and `needs_consent_answer` is never raised: both are in the contract, waiting. The place is `TREATMENT_WORK_PORT` (clinical declares it, `dental-plans` answers it): `prepare` reads after the mouth is held, then one synchronous question for each command. Both questions are passing refusals and may come together; the same `commandId` returns with its answers, and `ask` is not in its fingerprint.
- What is done is read from the mouth before and after a command, so ask about what joined it, not about the command's kind. Work of no plan has a `dental_done` row too.
- A new table hanging off a visit, plan or invoice needs nothing in a chart's merge; one with a patient does.
- The migrations of B-02-07 are the newest: generate yours after `main` is in.

## Design
**Tables** (tenant, FORCE RLS): `consent_text` (append-only; a row is a version of a kind, or its archiving), `dental_consent` (one row per consent; a trigger freezes its words, line and treatments and lets it go one way), `dental_consent_item` (append-only: a treatment as it was named), `dental_done_consent` (append-only: how the consent stood when a work was done without a valid one). `session` gains `with_patient_id` and its time. `clinical_list_review` gains `profession`, with one review for each in the list `consent_texts`.

**What covers what** is computed, never stored: `packages/dental-plans/src/consents.ts`, table-driven. Named by the treatment of the plan or its records, or by the same need at the same place (but «general» is no such need: it covers what it names alone); 6 months, 12 for an implant, none for orthodontics and the general one; a guardian's signature ends when the patient turns 18. A refusal or a withdrawal later than a signature is the word; a photo that was hidden covers nothing.

**A consent** starts as a draft with frozen words. From there: the device (`with_patient`, then `signed`), a paper with its photo (`on_paper`) or `refused`; what was signed can be `withdrawn`; any is `cancelled` once, by its own dentist. What was signed is a numbered document of A-08 of the kind `dental_consent`, made in the transaction of the signature: its file, hash, print, cancelling, release and export are A-08's and A-11b's.

**The lock** is a column of the session, set last in the transaction of the hand-over. The guard answers 423 `with_patient` before it looks at roles or the clinic, on every route but `GET /auth/session`, `POST /auth/sign-out` and `/consent-page…`; open live connections of the session are cut (code 3502). The locked session holds the id of the hand-over, not of the consent, so a second hand-over makes the first page say that there is nothing to sign.

**«تم اليوم»** asks in `TREATMENT_WORK_PORT`, as the charge does: only a command with `ask` is asked back (`needs_consent_answer`), everything else is recorded, and `dental_done_consent` keeps the word and whether the dentist was told.

**Ports.** Clinical declares `CONSENTS_PORT`: the mark on a withdrawn paper, the consent of a timeline row and of a tooth, refusals nobody signed. `dental-plans` answers it.

## Decisions
Taken without asking, on the owner's word of 2026-12-30 (full delegation for the rest of B-02); each can be changed later. Those that touch law or the clinic's rules are OD-345.

**Texts**
- **Offered:** the clinic's newest version, else Shifa's live one, else 409 `no_text` with what there is instead (`general` when that has a text, `paper`, `write` for who may).
- **The clinic's own paper form** (`ownPaper`): the consent has no words, is not handed over and not printed; only its photo is attached.
- **A second review of another profession** makes a version live at once, as one review does for A-08's other lists, unless the list was hidden by hand: then it stays hidden until it is shown again.
- **`ClinicalListVersion.review`** stays for the lists with one review; `reviews[]` holds both of `consent_texts`.

**Starting and signing**
- **The general kind takes any treatments**; another takes only treatments that need it (400 `one_kind`).
- **Work already done may be signed late.** It keeps its real time and does not take away what was kept.
- **`GET …/consents` says what is needed**: treatments of live plans that are neither done nor declined, and planned records no plan holds.
- **An assistant hands over and attaches** a consent a dentist started, with `dental.chart.assist`; only the dentist who started it cancels it, any dentist of the clinic refuses and withdraws.
- **A paper is a numbered document too** («وُقّعت على الورق»), so it is on the timeline and in the app as the others. `signedOn` may not be after today; the photo is an attachment of the same chart that is not hidden. Who signed is typed or left to the photo.
- **A refusal the patient signed is a document; one they did not sign is a row of the timeline.**
- **`Consent` gains `signedOn`** beside the contract's `signedAt`: a paper has a day and no hour.
- **Cancelling** cancels its document with it (reason `other`), and takes it back from the patient's app.

**The device**
- **Leaving without signing keeps the lock**, and signing is still possible while the page is there.
- **Going back** needs the password of the member who is signed in on it, not a code. Wrong ones count toward the same limit as signing in. It works in a clinic that was suspended meanwhile, and answers nulls when the consent went elsewhere.
- **Signing twice:** the same command answers its number; another answers 409 `already_signed` with the number, which the page shows.
- **Idle time runs on** while the patient reads: the page's own reads count as use of the session, and a session that ends leaves the consent waiting, to be handed over again.

**Who sees it**
- **A consent's paper asked by who may not read the notes** answers as one that does not exist; it is in no list or count of reception.
- **423 in the clinic web means "later"**, as 429: a note, a tooth, a prescription, a report, a file and the outbox keep their work and send it after the return. Live connections cut by the lock begin again with a new token, then read everything once more.

**Migrations.** Both expand: `20261230100917_b02_consents` and `20261230100920_b02_consents_policies` (FORCE RLS, grants, guards). The unique of a list's review becomes two partial ones, no weaker for the other lists. Going back needs the sessions that are with a patient ended.

**After the first review**
- **Who signs for themselves** is counted from the latest day an estimated birth date allows, so somebody registered as «17» needs a parent for a year. The app's own rule (when a parent's access ends) looks the other way and stays.
- **Work that arrives late** (without a connection) is judged by what the patient had said when it was done. A command that says no `ask` and is more than ten minutes old counts as late, though never as older than its visit, whatever the device's clock says; where that time changes the word, the audit log says how it stood by now (`since`). A paper has no hour: one of the same day was there, unless the dentist said «متابعة دون موافقة».
- **Done again on the row of an invoice that is out**, the newest word counts: `dental_done_consent` keeps `signed` for that case alone.
- **«None» of the price list counts**: the chart's own idea of what a work needs is used only where no treatment of the list fits it.
- **Printing** asks `clinical.documents.print` too, but of its own dentist, as every paper of A-08.
- **Consents of a branch the member does not read** are left out of the list, the tooth's history and the single read, as its papers are. How a treatment stands is said all the same: it is the patient's safety.
- **The desk's live channel hears nothing of consents**, so B-02-10 reads again when the visit comes back into view.
- **One sheet of paper is the signature of one consent** (400 `photo_used`), until that one is cancelled.
- **A cancelled consent is never sent to the app again.**

**After the audit of B-02 (2026-12-30)**
- **What needs a consent is named once.** A treatment whose offer expired was listed by its plan and again by its record, and the paper named the tooth twice: the plan that holds the record says it, else the newest that waits for it.
- **Work that is done keeps the kind and the name of what was charged**; planned work takes any kind that one of its fitting treatments needs, is listed as signed when one of them is, and a general consent for it covers whichever it turns out to be. A consent could be asked for under one kind and begun only under another.
- **A signature by who may not sign covers nothing**: a minor's own or a sibling's, once the birth date is corrected. A parent's, for who turns out to have been 18, reads as over (`old`). A paper that does not say who signed stands.
- **Who went on without a consent, and when, is read back**: `Mouth.withoutConsent`, by record, shown in the tooth's history under the work.
- **A page whose consent was handed over on another tablet** answers `left` with no content, as the contract says, in place of 409: the page then says that there is nothing to sign. Signing it is still 409.
- **A refusal the patient signed is never sent to the app**, where its row would read as a consent (criterion 16). It stays a document of the chart.

## Locked test changes
New tests: `apps/api/test/dental-plans/consent*.test.ts`, `packages/db/test/dental-consent-guards.test.ts`, `packages/dental-plans/test/consents.test.ts`, `packages/print-templates/test/consent-*.test.ts`, `packages/web-shell/test/b02-with-patient.test.ts`.

Older tests that follow the contract, none loosened:
- `dental-plans/charge-support.ts` (`charged`) and `charge-done.test.ts`: a command that asks answers «متابعة دون موافقة» for treatments that need a consent; the question has its own tests.
- `clinical/documents.test.ts`, `clinical/prints.test.ts`: the mark of a cancelled paper has `withdrawnOn: null`.
- `support-access/support-matrix.test.ts`: the reads of consents answer like the other reads of a chart, and the patient's page 409.
- `clinical-lists/platform-lists.test.ts`, `drug-lists.test.ts`: a ninth list, `reviews`, `profession`.
- The lists of routes, chart foreign keys (`patients/merge-steps.test.ts`), tables, grants and paths (`route-matrix.plans.ts`, `table-access.*.ts`, `tenant-access.test.ts`, `privileges*`), and the shared response fixtures: the new fields, and an answer of each new shape and error.

After the audit of B-02: `consent-page.test.ts`, «has nothing to sign once the consent went elsewhere», said 409 for reading the page; it says `left` with no content now, as the [contract](../specs/dental/B-02-screen-contract.md) does. Signing there is still 409.

## Stopped at
Merged (PR 425).
