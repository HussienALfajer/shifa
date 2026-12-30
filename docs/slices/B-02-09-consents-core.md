# B-02-09 API: consents, their texts and the locked tablet

Status: Planned · Tier: T0 (signed documents, session lock, patient data) · PR: auto-merge · Branch: the thread's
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

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
