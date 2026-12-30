# B-02-06 Patient app: «خطة العلاج»

Status: Done · Tier: T1 · PR: auto-merge · Branch: the thread's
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
- **The app is 0.3.0**, the first version the server sends the kind `plan` to.
- **What was chosen and not sent lives in memory only**, and outlives the page and the file's lock; it goes with the account. Each choice remembers the terms it was made on (price, standing, the other solutions of the place): when the plan is replaced, only the choices on what did not change stay.
- **What the last page says is what is sent:** every asked treatment goes out as yes, no or open. The other solutions of a place that was answered are not listed as refusals of their own.
- **An answer nobody confirmed is never called "not sent".** It goes again under the same `commandId`; when the plan comes back as that answer made it, the app says that it arrived.
- **Nothing changes under the finger that confirms it:** a plan replaced while the last page is open leads back to the plan, with the reason.
- **The lock is asked for once per answer**, and not on a phone that has no lock any more (`lockProven` null), as the file itself does.
- **A refusal for the clinic's reasons** (`record_held`, `currency_off`, `call_clinic`) leaves the plan readable with a call, without the buttons, until it is opened again.
- **The server says when a plan was sent again** (`editedAt`, null until then, in `app-papers.ts`): the phone erases its copy by it, and an open plan reads itself anew. The contract's fields are unchanged.
- **Cancelled treatments** are shown with «أُلغي» and stand outside every sum.

Different from the drawings:
- The buttons, the bar and the row icons are the app's own, and an opened paper has no tabs, as every paper since A-11b.
- `app-code` has no page: the server has no way to prove the number of an account that is signed in, so `app-unproven` tells the way (sign out in «حسابي», come in again with a WhatsApp code). Built since, in [B-02-11](B-02-11-prove-the-number.md).
- States without a drawing: `guardian_needed`, `call_clinic`, `stale`, `item_done`, `item_charged`, the choices while offline.
- After the critic: a tooth's place in words beside its number on the last page too; a call beside every sentence that asks for one; «لا يُحجز موعد جديد» where an appointment stands; «لن يصل مرتين» and «لم يدخل في فاتورة» in place of «يُحسب», which means two things; at twice the text size the buttons come after the text, as in `app-last-big`.

After the audit of B-02 (2026-12-30):
- **Work done without a yes is not called accepted:** the sum says «ما قبلته أو أُنجز» once something is done, «مجموع ما أُنجز» when all of it is, and a finished plan says «انتهى العمل في هذه الخطة.»
- **An answered plan whose offer ended has its call button,** beside the sentence that asks for a call.
- **An answer that arrived while its reply was lost is said to have arrived,** also when the patient changed it and sent again; the change stays open.
- **`item_charged` brings the plan as it stands** (`WITH_COPY`), so the charged row is read only and the rest can be sent.
- **After a "no" to the rest of a plan already begun,** the last page does not say that nothing will start.

## Locked test changes
None: the tests came in the same commit as the code, not before it.

## Evidence
- `apps/patient-app/test/data/plan_draft_test.dart` (on the contract's own example answers), `test/screens/plan_test.dart` and `plan_refused_test.dart` (what is sent, a lost answer that did and did not arrive, the lock, every refusal, offline, a kept copy that is erased, a child, another adult, the screen reader's names), `plan_pictures_test.dart`: 32 states, each on a phone, in the dark, and on a small phone at twice the text.
- `packages/shifa_ui`: goldens of the treatment, its parts and the row, and `patient_components_test.dart` (48 dp, names, twice the text).
- `critic`, one round beside the approved drawings: eleven points, all taken; the code page is in the [backlog](../backlog/from-B-02-06.md).
- `reviewer` on `66adfe49`: one high, three medium, three low, all fixed, each of the app's with a test where the screen shows it: an open plan did not notice a newer offer (the server never said when a plan was sent again), a choice that was not sent kept an erased plan readable, a 410 to the answer waited for a second request, "send again" could follow a plan that had changed; an expired offer's sum stood under "not decided yet", an answer could not go back to undecided alone, an unknown kind opened as a consent.
- Not seen here: a real phone, TalkBack, an emulator, and one journey from the clinic's sending to the Flutter screen. The consent paper is tested with a made answer until B-02-09 sends one.

## Stopped at
Merged with this line.
