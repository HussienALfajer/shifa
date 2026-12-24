# A-10-04 UI code 1: the screen that speaks, and what reception sees

Status: Planned · Tier: T0 (offline reception, device token) · Branch: `feat/A-10-04-ui-speaking-screen-and-queue` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
Sound cannot be heard in CI: tests check what was scheduled and when. A real TV box is the pilot gate, not this slice's.
