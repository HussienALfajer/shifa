# B-03-02 API: the safety questions, risks and chips

Status: Planned · Tier: T0 (clinical records, RLS) · PR: auto-merge · Branch: the thread's
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), criteria 1–7, 11, 18, 19 for the questions · [contract](../specs/dental/B-03-screen-contract.md), rows owned by B-03-02 · Requirements: DEN-26, CLN-28, CLN-29, CLN-37
Needs: B-03-01. Not to start before the owner asks for it (2026-12-31).

## Goal
The clinic's server asks, keeps and compares the safety questions, and every risk stands as a chip.

## Plan
1. An ADR: coded answers in the template engine, which holds text alone today.
2. `packages/dental-care` (new, pure): standing of the answers, what a yes writes, `FileNow`, the words of an INR.
3. The platform list `safety_questions` with its sentences by kind of work, hidden until reviewed; the review names a dentist.
4. History: `risk`, `past`; `pastMedications[]` for every reader of current medicines; `AlertChip.risk`. Expand only.
5. Answers by day, a yes and its history item in one transaction, «لا تغيير», what the patient wrote in the app confirmed at once, the INR.
6. A merge of two charts: a risk stays, answers that differ count as not asked.

Tests written first: each question's yes makes one item and a second yes no second one; a disagreement; a medicine prescribed after twelve noes; the summary with one question missing, one not confirmed today, a risk only the file knows; past medicines never printed as current; a guardian; 18 since; the present editor saves a medicine and clears no risk; no text of the list names a dose or tells to stop a medicine; isolation.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
