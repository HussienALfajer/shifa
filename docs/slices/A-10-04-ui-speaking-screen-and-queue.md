# A-10-04 UI code 1: the screen that speaks, and what reception sees

Status: In progress (part 1 built 2026-12-24) · Tier: T0 (offline reception, device token) · Branch: `feat/A-10-04-ui-speaking-screen-and-queue` (a project thread uses its own)
Spec: [A-10](../specs/scheduling/A-10-voice-calling.md), criteria 3–6, 12–23, 31–33, 40, 41 on screen · Requirements: VOX-11 to VOX-20, VOX-24, VOX-25 · Decisions: ADR-0046, ADR-0047, ADR-0059
Needs: A-10-03. A-10-05 can start once part 1 is merged, or takes the components from this branch.

## Goal
Pressing «التالي» makes the waiting-room screen speak, also without internet in the second window, and reception sees at once when a call was not heard.

## Plan
**Part 1: components** in `packages/ui` from `A10SheetComponents`: SoundState, VolumeSlider, PlayButton, CallConfirm, and the eight icons (`/ui-component`).
**Part 2: the player** in `packages/web-shell/src/waiting/tv`: pack storage with hashes and changed files only; the queue of announcements (order, 1.5 s apart, 60 s, never twice, undone dropped); fallback order; blocked sound and one press; quiet, muted, test; Wake Lock; results sent and kept while offline.
**Part 3: the board**: card notice, the alert above the cards, strip, mute dialog, «دوري», «الشاشات», the offline part of the log's data.

Tests written first: the queue with a fake clock (five calls in a second, duplicate, 61 s old, undone, recall); damaged clip; half a pack; blocked sound; reload with the network off; the second window set to show only speaks offline and stops when back; the alert for each cause; journeys against the real backend.
Estimated hand-written lines: ~6,000 (above ADR-0032 by the owner's choice).

## From A-10-01
Boards `A10Board`, `A10QueueCard`, `A10MyQueue`, `A10Screens`, `A10Tv`, `A10Tv720`, `A10SheetComponents`. On the board the alert sits above the cards and the cards keep their order.

## Part 1: the components (2026-12-24)
In their own PR so that A-10-05 can start beside parts 2 and 3. SoundState (with `SoundResult`, what one screen did with one call), VolumeSlider, PlayButton and CallConfirm are exported from `@shifa/ui` (`src/voice.ts`), with stories, gate tests in both directions, their part of the design-system bundle, and the eight icons.
- The slider moves by 10, as the contract says; the sheet's sample moved by 5.
- A disabled slider's number is muted, not the disabled grey of the sheet, which fails the contrast rule for text.
- Two results the contract has are not on the sheet: «ظهر دون صوت: مكتومة» (`muted`) and «أُلغي قبل أن يُنطق» (`undone`), both in the calm look of «وقت هادئ».
- Review: no blocking finding; five small ones fixed (`playId` starts the line again for the next clip, a correction without a value starts at 0, notes and a stronger test).

## Stopped at
Part 1 done; parts 2 and 3 next.

## Notes for the next session
Sound cannot be heard in CI: tests check what was scheduled and when. A real TV box is the pilot gate, not this slice's.
