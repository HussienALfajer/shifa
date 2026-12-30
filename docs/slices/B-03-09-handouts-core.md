# B-03-09 API: handouts and dental templates

Status: Planned · Tier: T0 (papers to the patient's app) · PR: auto-merge · Branch: the thread's
Specs: [B-03c](../specs/dental/B-03c-surgery-and-handouts.md), criteria 10–19 · [contract](../specs/dental/B-03-screen-contract.md), rows owned by B-03-09 · Requirements: DEN-56, CLN-17
Needs: B-03-07. Not to start before the owner asks for it (2026-12-31).

## Goal
A handout is a paper of A-08 with frozen words, printed and in the app.

## Plan
1. The platform list `handouts`, reviewed by a dentist; the clinic's own texts as versions; which treatment gets which.
2. The kind `handout` on every route of papers, as the contract's table has it; a print of its own.
3. The app: the kind only for a version that knows it, the owner's switch, waiting for an account.
4. `rx_templates` in a new version with `dental` and `warning`; for a verified dentist's adult patient alone.

Tests written first: hidden, reviewed, the clinic's own first; a text changed meanwhile; print goldens; reception's row and the push name nothing; the wrong patient; an old app; every antibiotic has its warning; every line names a drug of the list.
Estimated hand-written lines: ~5,000.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
