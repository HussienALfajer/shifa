# B-02-09 API: consents, their texts and the locked tablet

Status: Planned · Tier: T0 (signed documents, session lock, patient data) · PR: auto-merge · Branch: the thread's
Specs: [B-02c](../specs/dental/B-02c-consents.md), all criteria · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-09 · Requirements: DEN-27, CLN-22
Needs: B-02-02, B-02-07 (the question at «تم اليوم»).

## Goal
A consent is signed on a locked tablet or on paper, never changes, and its absence is told and kept.

## Plan
1. List `consent_texts` with two reviews by profession; the clinic's own versioned texts; Shifa's six drafts, hidden.
2. Consents: draft, frozen text, signature, document with its hash, paper with its photo, refusal, withdrawal, cancelling; what a consent covers and for how long (`packages/dental-plans`).
3. The session state `with_patient`: a token for the page alone, 423 on every other route, the password to return.
4. `needs_consent_answer` filled; timeline, tooth history, release, export; nothing to reception.

Tests written first: hidden with no review and with one; clinic text first; the hash after every change around it; every route refused while a patient holds the tablet; the table of what is covered; done is never refused for a consent; reception sees nothing.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
