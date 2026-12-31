# B-03-05 API: the question before an operation, tooth tests, root canals

Status: Planned · Tier: T0 (clinical records, charging, patient data waiting on a device) · PR: auto-merge · Branch: the thread's
Specs: [B-03a](../specs/dental/B-03a-safety-and-examination.md), criteria 8–11; [B-03b](../specs/dental/B-03b-root-canal.md), all but its screens · [contract](../specs/dental/B-03-screen-contract.md), rows owned by B-03-05 · Requirements: DEN-24, DEN-25, DEN-44, DEN-45
Needs: B-03-03. Not to start before the owner asks for it (2026-12-31).

## Goal
A canal treatment lives over visits and dentists, is asked about once and charged once.

## Plan
1. Part one, the question: `operation-check`; `needs_answers` with safety, teeth, consent and charge in one answer, the two older answers kept for older clients.
2. Part two, the canals: tests, treatments, canals with every value, sessions, two writers on one canal, corrections, stop, go on, mistake; the nine states computed in `dental-care` from the chart.
3. Finishing through B-02's one write; consent at the beginning.
4. «بدأ» in the plan, at reception, in the stop's preview and in the patient's copy.
5. The shelf «لم تُربط بعد» for sessions and tests whose command was refused.

Tests written first: every row of the table of B-03b 5 by real chart commands, and after a merge; all of safety, consent and charge missing: asked once, kept once, the command twice; three visits, two dentists, offline: one line; signed, marked wrong, continued, finished: one line; signed 7 months before the end; refused, withdrawn, 18 between two sessions; the patient's own "no"; reception's answer holds one word more; the copy holds no canal.
Estimated hand-written lines: ~8,000. Parts: the question; canals.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
