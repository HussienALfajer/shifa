# B-03-03 API: the examination

Status: Planned · Tier: T0 (clinical records, patient data waiting on a device) · PR: auto-merge · Branch: the thread's
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), criteria 12–20, Offline · [contract](../specs/dental/B-03-screen-contract.md), rows owned by B-03-03 · Requirements: DEN-23, DEN-53, CLN-02
Needs: B-03-02. Not to start before the owner asks for it (2026-12-31).

## Goal
A full examination, the jaw joint and the wear are kept by visit, and a finding waits until it is answered.

## Plan
1. `dental-care`: results of the joint and the wear, what is finished, what «الباقي سليم» answers.
2. Examinations with places, findings, bite, joint, wear; the last one beside, never copied; open findings on the chart and the summary.
3. The device's queue: an examination refused because the visit was signed, taken into a later draft with its real day.
4. `careInNote[]` for lines of the note.
5. One table-driven test over every place that asks whether a visit is empty or the patient was seen.

Tests written first: not looked at is never counted, printed or sent as healthy; sums at 2, 3, 8, 9, 13, 14, five sextants give none; any yes, 34 mm, a child; two writers; refused offline, taken over, dropped; `pack.dental` lost; isolation.
Estimated hand-written lines: ~4,500.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
