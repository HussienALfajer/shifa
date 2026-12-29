# B-02-04 API: the plan in the app, reception and booking

Status: Planned · Tier: T0 (answers from outside the clinic, patient data) · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 16–23, 25 · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-04 · Requirements: DEN-30, PAT-25
Needs: B-02-02.

## Goal
A plan reaches the patient's app, their answer comes back safely, and reception sees and books it.

## Plan
1. Release of an offered version: preview, send, withdraw, a newer offer not sent; `Paper` kind `plan`, only for an app that knows it.
2. `POST /patient/papers/:id/answers`: who may, proven phone, lock, one answer for a repeat, each refusal; rate limit.
3. `DeskPlan` as a type of its own; answers from the app with the phone, `takesBack` first, handled.
4. Booking: `planItemIds[]` on an appointment, freed when it is cancelled, missed or ends undone.

Tests written first: every refusal of criterion 17 and 18; a child turning 18; a repeat; two phones at once; reception's answer holds none of the excluded fields; push without a clinical word; isolation for clinic and account.
Estimated hand-written lines: ~5,500.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
