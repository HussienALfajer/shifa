# B-03-04 Screens: the safety questions

Status: Planned · Tier: T0 (clinical records) · PR: auto-merge · Branch: the thread's
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), criteria 1–7, 9; Screens · [contract](../specs/dental/B-03-screen-contract.md), rows owned or drawn by B-03-04 · Requirements: DEN-26
Needs: B-03-02. Not to start before the owner asks for it (2026-12-31).

## Goal
The assistant asks a patient the questions in a few minutes, and nobody overlooks an answer.

## Plan
1. `AlertChip` of `@shifa/ui`: an icon and a word for each risk.
2. «أسئلة السلامة»: the first time, some answered, a yes opened, disagreement, from the app, nothing changed, old, a guardian, hidden, offline, read only, an earlier day.
3. The chips in every clinical header and on the prescription; the card on the patient's file.
4. Admin web: the questions with their sentences and review.

Tests written first: browser journeys: first time, six months later in one press, a wrong press taken back leaves the file as it was; a client that does not know a risk still draws the header; contract tests of each row.
Estimated hand-written lines: ~6,500.
Reviewers: `reviewer`, `critic` on screenshots, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
