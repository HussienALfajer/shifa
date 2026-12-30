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

## From B-02-04
- **The version decides:** the API sends the kind `plan` from 0.3.0 on (`PLANS_SINCE` in `apps/api/src/config/patient-app.ts`). Raise the app's version with this slice. Until then `paper.dart` reads the kind as unknown.
- **`whyNot` has two reasons the drawings do not show:** `guardian_needed` (a holder under 18, or a child added by another relation) and `call_clinic` (the clinic is suspended; with its phone). They need words of their own, near `app-other`.
- A refusal about the plan carries `planCopy`: show it and keep the choices on what did not change. 409 `record_held` and `currency_off` come without it: «راجع العيادة».
- `lockProven` is null while the lock is off, true once passed; false is refused with `lock_needed`.
- `appointment` stays on a treatment that was taken back while its appointment stands; `stillBooked[]` names it once more in the answer.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
