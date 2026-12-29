# B-01-04 Components: the mouth and the tooth card

Status: Done (#408, 2026-12-29) · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 5, 7–10, 21, 22 · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-04 · Requirements: DEN-01 to DEN-07
Needs: B-01-02 (the chart package). Approved drawings: [`design/screens/dental-chart/`](../../design/screens/dental-chart/README.md).

## Goal
The approved solid mouth, its flat stand-in and the tooth card are product components that take the same records and give the same presses.

## Plan
1. A package `packages/mouth` for the drawing, loaded only when a mouth is shown: the solid mouth (three.js), the flat one (SVG), one interface; geometry made ahead of time where it shortens the opening.
2. The choice of drawing: solid by default; flat without WebGL, or where the device proves too slow, and by the person's own choice, remembered on the device.
3. In `packages/ui`: the tooth card, the item picker with number keys, the legend, the status patterns; tokens added to `packages/tokens` first.
4. Keyboard and screen reader: every tooth is a button with its name and what it has, in both drawings.
5. Stories with RTL, axe and screenshots, light and dark, laptop, tablet, phone.
6. Bundle check: the clinic's other pages do not load three.js.

Tests written first: the same press on both drawings gives the same tooth and surface; each status told by pattern and word; opening and press budgets with the processor slowed (21); no WebGL gives the flat one; axe.
Estimated hand-written lines: ~6,000.
Reviewers: `reviewer`; `critic` on the screenshots before the owner sees them. An impacted tooth shows as come through on the solid mouth: keep it, and ask the dentist who tries the chart.

## Decisions
- **`packages/mouth` does not know `@shifa/ui`.** The marks and signs come in as `pieces`, so the legend shows the very same ones; `@shifa/ui` has the mouth as a development dependency, for the story that shows all of it together.
- **Who chooses the drawing:** the person's wish wins over "too slow", never over missing WebGL. Too slow means that opening kept the page busy for more than 2.5 s in all, or that one picture takes more than 140 ms; it is remembered on the device. A lost graphics card, or a part that does not load, gives the flat mouth.
- **The geometry is worked out on the device,** in slices of 12 ms, not shipped: it costs about 0.4 s on this machine (1.2 s slowed four times) and would weigh more as a file. The crowns are kept for the next mouth.
- **Only the view that records.** The explanation (B-01-07), the gums (B-05) and the closed jaws of the prototype come with their slices.
- **The solid part is not in the service worker's list:** most clinics have no dentist. It is loaded with the first mouth; offline before that, the flat mouth is shown.
- **A shape for every status.** Decay is spotted on the flat mouth, where the drawing had it plain; every mark of the legend has a shape of its own, where the drawing had coloured squares; a finished root canal is a ring in both drawings. In dark, the marks of the legend stand on a light ground, as on the mouth.
- **The surface V** (near the neck) is painted when a record has it, and is not offered on the card, as in the approved drawing. Its word is «العنقي»: B-01-01 had «دهليزي» for it, which is the word of B. A question for the dentist who tries the chart.
- **A steel crown** is drawn as a crown with its own sign, a veneer on the cheek side with its sign.
- **The signs of a tooth** hang under its number; where the next number is close, as in a child's mouth and on a phone, they stand beside it.
- **A digit that begins no tooth** (9, 0) does not wait for a second one, and only the numbers of teeth are given on.
- **The favourites answer to Shift and a digit** (criterion 18), because plain digits type a tooth's number.
- The stories of the whole mouth are shown once, not in the eight combinations: the sheet is light and left to right in all of them, and eight flat mouths took longer to photograph than the check waits. The card, the picker and the legend keep all eight.
- `verify` has one more step in its `ui` part, `mouth-browser`: the drawings are measured there, away from the other tests.
- The drawings were carried over from the approved prototype before their tests were written, not after; the tests of the card, the picker and the legend were written with their code.

## Known and left
- An impacted tooth shows as come through on the solid mouth (as planned: ask the dentist).
- Line of work left: [backlog](../backlog/from-B-01-04.md).

## Locked test changes
None.

## Stopped at
Built.

## Evidence
- Screens: the stories Components/Mouth (solid at 1366, 820 and 390 px, in dark at 1366, adult and mixed teeth; flat), compared with `design/screens/dental-chart/` (tooth-chosen, tablet, phone, dark, flat, clinic-mixed). Differences: the shapes of the marks above; the mark a surface holds sits on its button's corner; MOD and the numbers as drawn.
- `critic` on the screenshots: ten findings, all fixed (among them: an implant without a crown looked like a whole tooth from above on the flat mouth, a finished root canal looked like a small filling, the legend in dark did not match the mouth).
- `reviewer` at `e430907d`, fixes in the commit "what the reviews of the mouth found": nine findings, all fixed, the main ones with a test: a press on one of several empty places in a row chose its neighbour; the chart's own records did not fit (`beside`); a crown on the flat mouth took the press from the surfaces under it; records that came while the solid mouth was built left the wrong gum; a note was drawn and not said.
- Budgets (criterion 21), processor slowed four times: flat opens in 1.4 s and answers in 0.08 s (0.18 s before each tooth was kept from being drawn again); the solid one costs the page about 0.4 s of processor time to open and 0.04 s for a press, so 1.5 s and 0.16 s on such a device. That leaves out the drawing and the waiting for it: no machine that runs the tests has a graphics card, and with another process drawing in its place it opened in 2.1 to 2.9 s here and 5.6 s in CI. How long a real card takes is therefore not checked by any test.
- Not checked: a real tablet or phone. How fast the solid mouth is there is known only when one is tried; the device measures itself and turns to the flat one.
