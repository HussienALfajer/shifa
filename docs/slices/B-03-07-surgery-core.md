# B-03-07 API: the surgery note and a piece of root

Status: Planned · Tier: T0 (clinical records, the right tooth, charging) · PR: auto-merge · Branch: the thread's
Specs: [B-03c](../specs/dental/B-03c-surgery-and-handouts.md), criteria 1–9 and their edge cases · [contract](../specs/dental/B-03-screen-contract.md), rows owned by B-03-07 · Requirements: DEN-50, DEN-25
Needs: B-03-05. Not to start before the owner asks for it (2026-12-31).

## Goal
An operation has one note, and the chart knows a piece of root that stayed.

## Plan
1. `packages/dental-chart`: a root piece with or after an extraction, its removal and undo, an implant or a bridge planned over it, the sentences of the explanation.
2. Operations: extraction of one or several, another surgery of the price list or in words; the note, closing one opened by mistake, stitches that wait.
3. «تم اليوم» of another surgery through B-02's one write, and back.
4. What does not agree between note, chart and charge, as `points[]`; an addendum that names the note.

Tests written first: one tooth of four not taken; done from the note, pressed again in the plan: one line; a drained abscess done, charged once, taken back; a piece taken out months later and undone, on an old day, in the copy; the first extraction undone; signed for 38 and not for 48; isolation.
Estimated hand-written lines: ~4,500.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
