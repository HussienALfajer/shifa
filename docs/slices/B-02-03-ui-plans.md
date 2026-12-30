# B-02-03 Screens: treatments, plans, offer and answer

Status: Done · Tier: T0 (prices and acceptance on screen) · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 1–15, 24 on screen · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-03 · Requirements: DEN-28 to DEN-30, DEN-33
Needs: B-02-02.

## Goal
The owner prices the treatments; the dentist writes, offers and prints a plan and records the answer.

## Plan
1. «الأسعار والخدمات»: dental details, picking, many prices.
2. «الخطط» in the visit and on the chart, every state; the plan with phases, alternatives, discounts and totals.
3. Offering, print preview, the patient's answer with the signature pad (made in `packages/ui`, used again by B-02-10).
4. Teeth of a plan marked on the chart's list.

Tests written first: journeys: chart to offer to partial acceptance; an edited offer keeps what was accepted; conflict; no prices for an assistant; axe in light and dark.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `critic` on screenshots compared with the drawings.

## Decisions
Treatments and prices:
- **«ما يقرؤه المريض» is a field of the dental details:** the contract needs it and the drawing had no place for it; it starts from the name.
- **«يناسب» also has «الأسنان الدائمة»,** and a combination it does not list (made by Shifa's own list) is kept as it is; «يُحسب لكل» offers only what the chosen sign can be counted by.
- **The buttons stand in the body of the page,** where the other services have theirs. How long an offer holds is set in «إعدادات الفوترة».

Plans:
- **Two ways to fill one gap can be planned at once** (`packages/dental-chart`): an implant and a bridge over its place, as the spec's second story and the drawing «زرعة أو جسر» ask. Before, the chart refused the second. When one is carried out the other is planned no more, and an undo brings both back. A dental adviser confirms it with the other rules (OD-17).
- **They become two ways of one place when the plan is made** only when there is one such implant and one such bridge; else «أضف بديلًا عنه» does it.
- **Another way on the same planned record** (a metal crown beside a zirconia one) takes the material said on the tooth back to «not said» in a visit; outside one it is refused with why.
- **A plan and its teeth are one read,** made once when either tab needs it, for it is audited; planned teeth that changed since are read once more when «الخطط» comes to the front.
- **While a plan is edited its card says «المجموع»,** not the number of the offer that is replaced; «قدّم العرض الجديد» waits for a change. An expired offer can be edited too.
- **A plan never offered can be stopped:** else a mistaken one could never be closed. Some treatments of an offered plan are stopped by ticks in the same dialog, not by one more act in each row.
- **«سجّل رد المريض» stays after everything was accepted,** as a quiet button: the patient may change their mind until something is done (criterion 14).
- **A signature stands for what was on the screen:** any change of the answer asks for it again; a refusal asks for none.
- **The notice of a conflict does not name who changed the plan:** `stale` carries no name (backlog).
- **Phases are not renamed:** the drawings show names and no way to give them.
- **The visit's bar («توقيع») is not over «الخطط»,** as drawn. Dialogs are 560 wide where the drawing has 720, and «إلغاء» comes before the act, as everywhere in the app.
- **Accepted treatments stand first in their phase once an offer is changed:** the server orders them so (`placed`, B-02-02), and the screen shows the order the next offer will have.
- **«حسم» as a percent is a decimal field, not − / +:** a percent may have a fraction, and every discount of the app is typed so.
- **An implant and a bridge are two ways only when the bridge hangs over the implant's place,** which the chart says in a visit; outside one the dentist ticks it. A bridge that rests on the implant needs both.
- **A stopped plan offers no printing:** its paper stays in «المستندات».
- **A plan of another branch takes the prices of its own branch,** read when a treatment is added.
- Left to their slices: sending to the app and reception (B-02-05), what was charged and booked (B-02-08), consents (B-02-10).

After the audit of B-02 (2026-12-30): «الخطط» is read again when the teeth disagree with what a plan says, not only when a record is new to it: a work taken back stayed «أُنجز» until the page was opened again.

## Locked test changes
- `packages/dental-chart/test/refuse.test.ts` (B-01): the line that refused a planned implant under a planned bridge is gone, because the approved drawing needs both; new cases say what holds instead.
- This slice's own, before they ever passed: `press`, `inDialog`, the document's answer and `pulled()` moved to `b02-plans-support.ts`; the fake server was cut in two for the lines limit (`b02-plans-book.ts`); «قبل الخطة كلها» is a button and a lost save says «لم يصل الحفظ», as drawn; the «تراجع» of the message is looked for in the message. No case was dropped. After the critic and the reviews: the words of a recorded answer («سُجّل … بيد …»), of a tooth that is in a plan («في «…»»).

## Evidence
- Screens: `packages/web-shell` `test/b02*` (113 cases) on a fake server that keeps the contract's rules; the paper in `packages/print-templates` (95); the chart's rule in `packages/dental-chart` and the API suites over it.
- The journey on the real server and database: `e2e/tests/clinic-web-b02-plans.spec.ts`, ten steps with axe in light, dark and on a phone: ready treatments and prices, a plan from the teeth, the offer and its paper, a signed answer to a part, a new offer, two browsers on one plan, an assistant who sees no price, the patient's file, a guardian who answers for a child, stopping.
- Compared with `design/screens/dental-plans/*.webp`. Differences are under Decisions.
- `critic` at `9399dcb4`: 13 findings, fixed or named under Decisions.
- `reviewer` at `9399dcb4`: 11 findings, one high (a bridge that rests on an implant was offered as its alternative). Fixed, but for one in the backlog: creating a treatment takes two requests.
- `security-reviewer` at `9399dcb4`: 5 findings, one high (a signature could be sent for an offer newer than the one the patient saw) and one medium (a plan stayed on screen after its reading was refused). Fixed, but for one in the backlog: the usual offer days need an audited reading.
- Second look at `47e956ef`: the first findings are closed; `reviewer` 2 medium and 3 low, `security-reviewer` 1 low. All fixed in `e07b8d9b`, each with a test. Two rounds are the most, so nobody looked at these last fixes again.
- Not checked: a signature by finger on a real tablet; a real printer; a dentist using it; screenshots of every rare state (they have tests only).

## Stopped at
Finished. Sending to the app and reception is B-02-05; what was charged is B-02-08.
