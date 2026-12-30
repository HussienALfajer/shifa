# B-02-10 Screens: consents, the patient's page and the texts

Status: Planned · Tier: T0 (the patient holds the clinic's tablet) · PR: auto-merge · Branch: the thread's
Specs: [B-02c](../specs/dental/B-02c-consents.md), all criteria on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-10 · Requirements: DEN-27, CLN-22
Needs: B-02-08, B-02-09.

## Goal
The patient reads and signs on the tablet; the dentist is warned where a consent is missing; the owner writes the clinic's texts.

## Plan
1. Consents in the visit and the plan: new, paper, refusal, withdrawal, cancelling, viewer.
2. The patient's page: reading, signing, guardian, cannot sign, left, offline, thanks, taking back.
3. The question at «تم اليوم» in its five forms.
4. «نصوص الموافقات» of the clinic; the six texts and their reviews in admin web.

Tests written first: a browser journey on a tablet: back button, reload, new tab and a typed address reach nothing; network lost; an empty or tiny stroke; guardian; several teeth with one signature.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `security-reviewer`, `critic`.

## From B-02-05
- `usePlanWords(patient)` gives every text of `dentalPlans` the patient's `sex`: write a text that names them with `{sex, select, …}`.
- «ما يراه المريض» of a signed visit has a card for the plans (`release-plans.tsx`), beside that of the teeth.
- `offerPlan()` in `e2e/scripts/seed-plan.ts` makes an offered plan on the real server for a journey.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
