# B-02-11 Proving a phone number inside the patient app

Status: Done · Tier: T0 (sessions, personal data) · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criterion 18 (`app-unproven`, `app-code`) · [contract](../specs/dental/B-02-screen-contract.md) · [ADR-0069](../adr/0069-reach-of-a-word-given-by-a-person.md), [ADR-0036](../adr/0036-whatsapp-gateway-pacing-and-reverse-verification.md) · Requirements: DEN-30, PAT-25
Needs: B-02-06, B-02-09 merged.

## Goal
A patient whose number only a reception confirmed proves it from the app, without signing out, and then answers their plan. Beside it: a person registered as «17» is a minor for a plan's answer, as for a consent.

## Plan
1. The server: a proof of the account's own number, asked for and read by a signed-in session; once the message is there, the session is whole.
2. The app: the page «أثبت رقمي», opened from the plan, the home page, «ملفات على رقمك» and «رقم هاتفي».
3. The age rule of a plan's answers, at reception and in the app.

Reviewers: `reviewer`, `security-reviewer`, `critic` on screenshots.

## Design
- **Routes:** `POST /patient/session/proof` (201 `PhoneProof`; 409 `conflict` when the number is proven already) and `GET /patient/session/proof/:id` (`SessionProof`: state and end). Both `@PatientOnly`, and the number is never in a request: it is the account's own.
- **A purpose of its own,** `patient_session`, among the phone proofs: the same code, phrase, ten minutes and limits as every patient's proof (5 an hour for a device, 100 an hour for a network), a reply and an audit event of its own (`auth.patient_session_proven`).
- **What it does** is what a sign-in by a code from the phone does (ADR-0069): the session loses `proven_in`, the account's other sessions that only a reception opened end, requests waiting on the account are refused, its other phones hear of it. All in one transaction, under the number's lock; one proof opens one session, of the same account on the phone that asked.
- **The app:** `ProofFor.session` beside the two proofs that were there, on the same `ProofPage`. When it succeeds, what was read while one clinic was reached is asked for again, the open plan with it, and the patient is back where they pressed. The code is kept on the phone as a sign-in's is: when Android stops the app behind WhatsApp, the home page asks once about the message that was sent, and the page goes on with the same code.
- **The age rule** is `signsFrom` of the consents, now also in `answers.service.ts`, `app-answers.service.ts` and `papers.service.ts`. The clinic's screens worked out the same thing from the typed date already.

Migrations, both expand: `b02_session_proof` widens the check of `phone_proof.purpose`; `b02_session_proof_grants` lets the auth role clear `patient_session.proven_in`, which it could already do by writing a whole session. Rollback: revoke the grant; the proofs of the new purpose go within a day, then the check may be narrowed by a contract migration.

## Decisions
Taken without asking, on the owner's word of 2026-12-30; what touches a rule is OD-347.
- **No birth year is asked:** whoever holds such a session gave it, waited the day, or the account named nobody yet.
- **The session's token stays.** An answer lost on the way would otherwise sign the patient out and erase what the phone keeps; it stays with a changed number too.
- **No way at reception:** its word is what this session already has. Without WhatsApp the account stays as it is, and the plan is answered in the clinic; the page says both.
- **«رقم هاتفي» of such a session** leads to the proof first, where the form was refused every time. The sentences that told the patient to sign out are gone from the app.
- **For a year after «17» was typed, a plan is answered in the clinic alone.** The parent's phone does not open such a file (A-11b takes the earliest possible birthday there, for the young person's privacy), and the holder is held to the latest one. Neither moves: the plan's band says that the guardian answers in the clinic, or from their phone if they see the file, until the clinic has the birth date.
- **On a page without a reception way** the notices of a stopped service, of too many codes, of a hidden number and of a phone without WhatsApp no longer send the patient to reception (the page of a new number gains by it).

Different from the drawings:
- `app-code` shows a six-digit code that arrives and is typed. The platform works the other way round since ADR-0036: the patient sends the code from their WhatsApp. The page is A-11b's approved «أثبت رقم هاتفك», after one page that says what is about to happen; so «أرسل لي الرمز» is «أثبت رقمي», and there is no «تابع إلى الخطة»: the app returns by itself.
- In a state that went wrong the page also says that the account stays as it is and that the plan can be answered in the clinic; where nothing else helps, its button is «رجوع».
- The home page and «ملفات على رقمك» have the button «أثبت رقمي» under the sentence on the one clinic, which was words alone; on the home page both stand below the papers now.

## Evidence
- API: `test/patient-app/session-proof.test.ts` (nine cases: two reads at once, another device, account and purpose, a late, used or moved proof, limits, deletion), the typed ages in `answers.test.ts` and `plan-answerers.test.ts`, the route matrix, the pinned OpenAPI paths, the privileges of the role.
- App: `prove_test.dart`, the plan's way there and back in `plan_test.dart`; pictures of every state on a phone, in the dark, and on a small phone at twice the text size.
- Reviews: `security-reviewer` approved 77bdfbdb: no way to a whole session without a message from the number itself. `reviewer` on the same commit: the guardian's words for a typed «17», the code lost behind WhatsApp, health and devices left from before the proof, a leftover «go to the reception»; all fixed, and approved in a second look at 1170b5e7. `critic` on the pictures: ten findings, all taken (clearer sentences, the whole message where WhatsApp does not open, a way back in every state, back that keeps the code, masked numbers that do not break over two lines).

## Locked test changes
- `settings_test.dart`, «a phone that a clinic alone confirmed is told how to go on»: it held the sentence that sends the patient out of the account, which this slice replaces. The refusal keeps its test, with the new words, in `prove_test.dart`.
- `plan_test.dart`, «until the number is proven»: the button leads to the proof and back, instead of to «حسابي».
- `visits_test.dart`, the words on the one clinic: new words, and the button beside them.
- `plan_refused_test.dart`, the guardian's sentence: new words. `typed_test.dart`: a masked number keeps its parts on one line, like a whole one (finding of the `critic`).

## Weak or unchecked
- Not tried with a real WhatsApp message on a real phone, nor with TalkBack.
