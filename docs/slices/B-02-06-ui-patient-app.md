# B-02-06 Patient app: «خطة العلاج»

Status: Planned · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 16–21, 24 in the app · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-06 · Requirements: DEN-30, PAT-25
Needs: B-02-04, B-01-08 merged.

## Goal
The patient reads the plan on their phone and accepts all of it or a part.

## Plan
1. The row in «ملفي», reading in every state, what is new or changed.
2. Answering, the last page, the lock, sent, changing an answer.
3. Offline while reading and while sending; the same command again.
4. The kind `consent` among the papers, drawn as A-11b's paper; the API sends it from B-02-09 on.
5. Small phone, large text, dark; TalkBack.

Tests written first: widget tests of each state and refusal; goldens of the main ones; a journey from sending to answer on the emulator (local).
Estimated hand-written lines: ~4,500.
Reviewers: `reviewer`, `critic` on screenshots.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
