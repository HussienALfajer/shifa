# B-02-10 Screens: consents, the patient's page and the texts

Status: In progress · Tier: T0 (the patient holds the clinic's tablet) · PR: auto-merge · Branch: the thread's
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
Places:
- **The card «الموافقات» is in «الخطط»** of the visit and of the chart, under the plans, with its own read; hidden on 403. Its rows: what needs a consent first (an unsigned one says «أكملها»), then other unsigned ones, then «موافقات أخرى». The dialog of an unsigned consent is a state that was not drawn.
- **It is read again** when «الخطط» comes to the front (after the teeth are sent), when the plan's treatments change, after its own writes, and when the window returns after a minute. No live signal says it.
- **The viewer is a full-screen dialog of its own** (`ConsentViewer`); the timeline opens a signed consent as any document, and a refusal nobody signed in this viewer.
- **The badge «دون موافقة» beside a plan's treatment** shows once the plan was offered.
- **The patient's page** is `/consent`, access `with-patient`, outside the clinic's list of pages. Its column is `max-w-2xl` (672 px; drawn 720 px, for which no token exists).

Handing over:
- **After the 204 the session in the cache is locked at once** and the other tabs are told; each asks the server. A lost answer is settled by asking again or by the 423.
- **The tab that handed over shows the reading page**; every other tab says that the device is with a patient. Their password dialog does not read the consent.
- **Nothing unsent goes with the device**: checked before the consent is begun, in every tab (the others have 400 ms to answer).
- **The idle time runs on** over the patient's page. After the return the visit opens at «الخطط» and the card says whether the patient signed.
- **The password field of the return is `new-password`**, so that a browser does not offer the member's saved one to the patient.

The question at «تم اليوم»:
- **«وقّع الآن» on planned work drops the record** and opens the new consent with the treatment chosen; work already in the mouth is recorded with `went_on` and signed late. Closing the question records nothing, and leaves the device at once.
- **Offline it is asked from the consents read on this page**; where they were not read, a treatment whose kind needs one is asked too. The blank paper is built from the clinic's text.
- **Whoever may not begin a consent** (an assistant) sees the question without «وقّع الآن».
- **A page closed with the question unanswered**: the kept work is sent later without asking and stays «دون موافقة».
- **A guardian's consent ends on the 18th birthday**: the question says so in words of its own, told from the day it is valid until.

Paper and texts:
- **Its own paper form is offered when there is no text**; printing starts the consent, and its photo is attached after.
- **The page and the paper read alike**: only the risks are a list.
- **The owner's editor keeps the typed words after a stale save** for copying, and turns saving off.
- **In admin web the six texts are one version with two reviews**, as the server keeps them, not a review of each kind as drawn.

## Locked test changes
- `b02-charging-saver.test.ts`: «records work whose consent nobody can be asked about yet, without the question» said what B-02-08 did until this slice. Replaced by «work whose consent is not in order» (4 tests: asked, answered with the same id, dropped, both questions together).

## Stopped at
Not started.
