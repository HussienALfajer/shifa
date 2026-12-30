# B-02-10 Screens: consents, the patient's page and the texts

Status: Done (#428, 2026-12-30) · Tier: T0 (the patient holds the clinic's tablet) · PR: auto-merge · Branch: the thread's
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

## Decisions
Places:
- **The card «الموافقات» is in «الخطط»** of the visit and of the chart, under the plans, with its own read; hidden on 403. Its rows: what needs a consent first (an unsigned one says «أكملها»), then other unsigned ones, then «موافقات أخرى». The dialog of an unsigned consent is a state that was not drawn.
- **It is read again** when «الخطط» comes to the front (after the teeth are sent), when the plan's treatments change, after its own writes, and when the window returns after a minute. No live signal says it.
- **The viewer is a full-screen dialog of its own** (`ConsentViewer`); the timeline opens a signed consent as any document, and a refusal nobody signed in this viewer.
- **The badge «دون موافقة» beside a plan's treatment** shows once the plan was offered.
- **The patient's page** is `/consent`, access `with-patient`, outside the clinic's list of pages. Its column is `max-w-2xl` (672 px; drawn 720 px, for which no token exists).

Handing over:
- **After the 204 the session in the cache is locked at once** and a mark is kept in `localStorage` (`held-mark.ts`: ids only). Every tab, also one that slept or that holds an older session, closes at the mark before it asks; only the server's answer opens it again and takes the mark away. A tab that learns of the lock from the server, because the answer of the hand-over was lost, writes the mark too. A lost answer is settled by asking again or by the 423.
- **At signing in after a hand-over** (the session ended, or the patient signed out) no remembered phone is shown and the password field is `new-password`, until somebody signs in; a sign-in page that was open already empties both fields.
- **The tab that handed over shows the reading page**; every other tab says that the device is with a patient. Their password dialog does not read the consent.
- **Nothing unsent goes with the device**: checked before the consent is begun, in every tab (the others have 400 ms to answer).
- **The idle time runs on** over the patient's page. After the return the visit opens at «الخطط» and the card says whether the patient signed.
- **The tooth's history says under a work that it went on without a consent,** who recorded it and when (criterion 12, the audit of B-02). Not in the drawing.
- **A PDF the browser opened in a tab of its own is closed** by the tab that opened it, at the mark, at the first word of the server that the device is with a patient, and at sign-out (the audit of B-02, `clinical/files/outside.ts`). A tab that was loaded again since does not know it any more, and a browser that downloads PDFs keeps the file: a shared tablet is to be one that draws PDFs in the page.
- **The password field of the return is `new-password`**, so that a browser does not offer the member's saved one to the patient.

The question at «تم اليوم»:
- **«وقّع الآن» on planned work drops the record** and opens the new consent with the treatment chosen; work already in the mouth is recorded with `went_on` and signed late. Closing the question records nothing, and leaves the device at once.
- **Offline it is asked from the consents read on this page**; where they were not read, a treatment whose kind needs one is asked too. The blank paper is built from the clinic's text.
- **The server names the kind it asks for** (`consentKind` beside `consent` in `needs_consent_answer`, optional, no table): the screen guessed it before.
- **A treatment with a begun draft goes on with that draft**, never a second one beside it.
- **«احفظه ثم وقّع» and «وقّع الآن»** open one dialog for all the works that were asked about, once the last question is answered and what was done is saved; when it cannot, it says so.
- **Whoever may not begin a consent** (an assistant) sees the question without «وقّع الآن».
- **A page closed with the question unanswered**: the kept work is sent later without asking and stays «دون موافقة».
- **A guardian's consent ends on the 18th birthday**: the question says so in words of its own, told from the day it is valid until.

- **A withdrawal names who signed**: for a child's consent its parent, not the child.

Words and focus:
- **For a patient under eighteen** the words name the guardian («سلّم الجهاز لولي الأمر»), not the child.
- **A button that waits says for what**: the name, the relation, the reason or the signature, on the patient's page and in the refusal.
- **«النسخ» in «نصوص الموافقات»**, drawn «النسخ السابقة»: it is also where the text in use is read.
- **A signed consent can be read as text** beside its paper; on a phone what can be done with it stands above its facts.
- **The dentist's line has the dentist's name on the paper too**, as on the page the patient read.
- «سجّل سحب الموافقة», «ألغ الموافقة لخطأ فيها» and «أرسلها إلى تطبيق المريض/ة» say who acts; the drawn words read as if the patient pressed them.
- A dialog that asks a grave question starts on its closing button, a new one of `Dialog` (`startsOn`).

Paper and texts:
- **Its own paper form is offered when there is no text**; printing starts the consent, and its photo is attached after.
- **The page and the paper read alike**: only the risks are a list.
- **The owner's editor keeps the typed words after a stale save** for copying, and turns saving off.
- **In admin web the six texts are one version with two reviews**, as the server keeps them, not a review of each kind as drawn.

## Locked test changes
- `b02-charging-saver.test.ts`: «records work whose consent nobody can be asked about yet, without the question» said what B-02-08 did until this slice. Replaced by «work whose consent is not in order» (4 tests: it waits and goes again with its own id, both questions in one command, dropped when left, kept without a connection with its answer).
- `a07-services.test.tsx`, `a07-vitals.test.tsx`: «a device with the patient in between does not use up the id» (B-02-09) held the form open over a 423. The page now closes there. Replaced by the outcome: it closes, the visit is read again and shows what the lost command did, and nothing is sent by itself; the rule about the id is in `b02-consents-tabs.test.tsx`.
- `clinic-web-b01-teeth.spec.ts` (3): a canal done today without a consent is now asked about; the journey answers «متابعة دون موافقة» and checks the same record.

## Evidence
- The journey `clinic-web-b02-consents.spec.ts` on a tablet, with the real server and database: nine steps.
- Reviewed on 198499b7: `reviewer` (5 to fix, 3 small), `security-reviewer` (1 blocker: a tab open since before kept the chart when the server did not answer; 2 smaller), `critic` (10). All fixed with tests; second look on 1610a735: `reviewer` (5 to fix, 3 small), `security-reviewer` (no blocker; 4 to fix, 2 small), `critic` (8, no blocker), fixed with tests but for what the backlog keeps.
- Not tried: a real tablet, a printer, a screen reader. Leftovers: [backlog](../backlog/from-B-02-10.md).

## Stopped at
Finished.
