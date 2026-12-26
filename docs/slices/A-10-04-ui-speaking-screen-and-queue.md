# A-10-04 UI code 1: the screen that speaks, and what reception sees

Status: Done (#338, #345, 2026-12-24) · Tier: T0 (offline reception, device token) · Branch: `feat/A-10-04-ui-speaking-screen-and-queue` (a project thread uses its own)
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

## Part 2: the player (2026-12-24)
`packages/web-shell/src/waiting/tv/voice/`: `speaker.ts` (the browser's sound and the app's own chime), `store.ts` (IndexedDB `shifa-voice`: clips by hash, the play list in use and the next one, results not sent yet; in memory where the browser refuses), `pack.ts` (changed files only, each checked by its hash; a new version is used between two calls), `player.ts` (order, 1.5 s, 60 s, never twice, undone dropped, fallbacks), `hearing.ts` (volume of the hour, or why silent), `engine.ts` (them together), `use-voice.ts` (the paired screen's reads and reports). The second window is fed by `BroadcastChannel` (`waiting/local-channel.ts`, checked on arrival), and the board sends its results (`queue/window-voice.ts`).
- The app chimes before anything is downloaded; the pack's own chime replaces it.
- A press gives the browser its sound and is answered by a sound test, which is no call.
- The TV's page has a main landmark and a heading now (axe).

## Part 3: the staff's pages (2026-12-24)
`queue/heard.ts` (whether a call was heard, the screen at fault, the moments at which that changes by the server's clock), `voice-alert.tsx` (the alert and the mute above the cards), `mute.tsx`, `screen-sound.tsx`, `screens-strip.tsx`, `mine/mine-heard.tsx`, `setup/screen-card.tsx`.

### Decisions
- Several unheard calls share one alert: the newest is said whole, the others by number and place.
- A screen is named at fault only when it is one for certain; else «الشاشات الناطقة غير متصلة».
- «دوري» names no screen: its answer holds none. It says that reception sees the alert.
- A clinic without the entitlement sees no word of the sound: the board asks `GET /queue/voice/clips` once when the voice is off (403 without it).
- Mute and the sound test need the whole board, as in the API: a doctor alone gets the plain «اختبار الشاشة».

### Different from the drawings
- The mute bar says who muted and until when, not since when: the contract has no such time.
- The mute's lengths are radio buttons (`RadioGroup`), the drawn chips have no component.
- The window's cell keeps «فتح النافذة» while it is closed: the way to open it was there before.
- «سجل النداءات», «سجل نداءاتي» and «إعدادات الصوت» are links to A-10-05's pages and come with them.

### After the reviews (2026-12-24)
- A screen that says «on» and let a call pass without a word is «الصوت غير معروف», and is named when it alone gave no answer.
- The window that only shows asks for its one press as soon as it opens: else the first call without internet was silent. Offline the board shows what the window itself says of its sound, never a fixed «on».
- «اختبار الصوت» sounds on a screen that only shows, and is refused on a muted window as it is on a TV.
- The mute says «بطلب من …» (no gendered verb); its button stands beside the title, where no Toast covers it.
- The alert offers the window only to who can also confirm what it said; other boards still give it its clips.
- A play list is checked clip by clip, also when read from the browser; a revoked TV forgets what it did not send; results older than a day are dropped; missing clips are asked for as soon as the network is back; an older answer never replaces a newer one on the TV.

## Evidence
| What | How |
|---|---|
| 12, 16, 19, 34 | `a10-pack`: changed files only, half a pack, damaged clip, stopped clip, a list that is none, the store over a reload |
| 13–15, 23, 33 | `a10-player` on a fake clock: order, 1.5 s, 61 s old, undone, duplicate, test when quiet, showing only and muted |
| 17, 18, 21, 27 | `a10-tv`: one press, Wake Lock, results kept and sent again, revocation |
| 19, 31 | `a10-window`: showing only and offline, the press, the results given when the server is back |
| 22, 32, 33, 40, 41 | `a10-board`, `a10-heard`, `a10-mine-screens` |
| Journey | `e2e/tests/clinic-web-a10-voice.spec.ts`: 4 of 4. First sound under 2 s from the press on the TV and under 1 s in the window (criterion 13) |

- The journey found what no unit test did: the player's report carried its sounds, IndexedDB refused it, and no result was ever sent. The fake store is now as strict as the server.
- Reviews: `reviewer` (two behaviour findings and the missing evidence, fixed), `security-reviewer` (nothing blocking; three of four low findings fixed, the fourth in the backlog), `critic` on the browser's screenshots (eight fixed, two older ones in the backlog).
- In Vitest instead of the browser: damaged clip, half a pack, changed clips only. Not run: a reload of the window with the network off in a real browser (the journeys block the service worker). The page's opening offline is A-05's shell and its test; what the window holds over a reload is `a10-pack`'s.
- Changed A-05 tests: `a05-board`, `a05-board-draw`, `a05d-screens`, `a05o-offline-board` follow the new wording and the strip's new cells.

## Stopped at
Done.

## Notes for the next session
- Sound cannot be heard in CI: tests check what was scheduled and when. A real TV box is the pilot gate.
- A-10-05: add the links «سجل النداءات» (alert, card notice), «سجل نداءاتي» (`mine/mine-heard.tsx`) and «إعدادات الصوت» (the card's menu on «الشاشات»). The unsent calls of this device are in the outbox (`offline.outbox`), the window's unsent results in its own store until the board passes them on: together they are the offline part of the log.
- `e2e/scripts/seed-voice.ts` publishes a pack of tones and switches a branch's voice on; `tonePack` is in `@shifa/voice-pack/testing`.
