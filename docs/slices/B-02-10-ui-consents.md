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

## From B-02-09
- **After a hand-over nothing of the clinic answers in any tab** (423 `with_patient`). The page after a reload or a typed address: `GET /auth/session` answers `withPatient: true` with no clinic, role or permission, so `decideRoute` must send it to the patient's page before it thinks of the clinic chooser. `GET /consent-page` in a session that is not locked: 409 `not_with_patient`.
- **Hand over only when nothing is unsent**: the queues keep their work on 423 and send it after the return (`saysNothing()` in `clinical/data.ts`, `outbox.ts`), but the patient would hold it meanwhile. A report's words are only in memory (`report-saver.ts`): count an open one too. Live connections are cut with code 3502 and begin again by themselves, with one `resync`.
- **`state` `left` with `content`** may still be signed. `content` null without `signed`: it was taken elsewhere, there is nothing to sign, only the way back.
- **Signing:** a lost answer is found by the same `commandId`, or by reading the page again. 409 `already_signed` brings `consentNumber`. A signature is at least as the plan's: 400 `empty_signature`.
- **The way back** answers `consentId` and `patientId`, both null when the consent went elsewhere or the clinic was suspended. Wrong passwords count toward the limit of signing in (429 with `until`). A patient can sign out: the device then stands at signing in.
- **The session's idle time runs on** while the patient reads and nothing is sent. Whoever comes back too late signs in again, and the consent waits «مع المريض»: hand it over again.
- **`Consent`:** offer acts by `allowed[]`. `signedAt` is null for a paper, whose day is `signedOn`. `photoId` null with `on_paper`: its photo was hidden, say that it covers nothing. `text` null: the clinic's own paper form, started with `ownPaper: true`. The signer of a paper is optional.
- **`no_text`** brings `consentOffers[]`: `general`, `paper`, `write`.
- **The question at «تم اليوم»** is `needs_consent_answer` with `consent` (the word and `consentOn`, its day), only with `ask`. It can come together with `needs_charge`: send both answers with the same `commandId`. Offline: ask from `PlanItem.consent` and `GET …/consents`, and say so.
- **No live signal** says that a consent was signed, attached or withdrawn (the channel is reception's too): read again when the window or the visit comes back.
- **`photo_used`** (400 on `attachmentId`): that photo is the paper of another consent.
- **Send `ask: true` whenever the device is online, and a new `deviceTime`** when «تم» goes again after «وقّع الآن»: without `ask` a time of more than ten minutes ago is believed, and a signature made since would not count.
- **Shown nowhere yet, on purpose:** `timeline-card.tsx` leaves rows of the kind `consent` out (a refusal nobody signed); a tooth's history has `consents`; `ListKey` in `admin/clinical-lists/data.ts` leaves `consent_texts` out. Its two reviews are `reviews[]` of a version, each with its `profession`; 409 `reviewed_by_this_profession`.
- **Shifa's six texts are drafts** in `packages/clinical-templates`; clinics see none of them until both reviews are recorded (OD-343).

## From B-02-08
- **Where the question goes:** `clinical/teeth/teeth-saver.ts` answers `needs_consent_answer` today by sending the command again without `ask` (`quiet: true`). Put the question there as `needs_charge` has it: `askedOf` and `isTakenBack` in `teeth-queue.ts`, `answer(commandId, charges)`, `view.asks`, and `clinical/charging/ask-charge.tsx` over the open visit. Both answers go with the same `commandId`; `teeth-saver.ts` is at its 400 lines, so new logic goes to `teeth-queue.ts`.
- **«تم اليوم» is pressed in a record's row** (`clinical/teeth/records.tsx`), by an assistant too, who sees no price.
- **A plan has views of its own now** (`clinical/charging/plan-money.tsx`: treatments, account, agreement, stop), in the dentist's plan and in reception's. The consents of a plan belong with the treatments.
- **Texts:** `charging.json` through `useChargingText(sex)`. The journey's helpers are in `e2e/support/charging.ts`.
- **A journey on the real server early:** it found what the fake server hid (the count of a bridge's units, the branch's price).

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
