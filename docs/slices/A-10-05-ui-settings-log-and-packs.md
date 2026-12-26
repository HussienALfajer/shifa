# A-10-05 UI code 2: «الصوت», «سجل النداءات» and «حزم الصوت»

Status: Done (#350, 2026-12-25) · Tier: T1 · Branch: `feat/A-10-05-ui-settings-log-and-packs` (built in a project thread, on its own branch)
Spec: [A-10](../specs/scheduling/A-10-voice-calling.md), criteria 9–11, 24–30, 34–39, 42–45 on screen · Requirements: VOX-06, VOX-10, VOX-15, VOX-25, VOX-27 · Decisions: ADR-0046, ADR-0047, ADR-0059, OD-272
Needs: A-10-03 and part 1 of A-10-04 (components).

## Goal
The owner sets what each room says and how loud, reception and doctors read what happened to each call, and the super admin reviews and publishes a pack by keyboard.

## Plan
**Part 1: «الصوت»** beside «الشاشات»: switch, times, volume, periods with the day bar, phrases with suggestions and listening, per-screen sound, every state drawn.
**Part 2: «سجل النداءات»**, from the board and «دوري», with totals and the unheard filter; the offline state from this device's data.
**Part 3: admin «حزم الصوت»**: upload and checks, listening and marking by keyboard, publish, stop, restore, the list of wrong clips.
**Part 4: set-up notes** in `docs/process/`: the TV's own volume, Fully Kiosk after a power cut, Chrome's autoplay option (criterion 29).

Tests written first: every state against the drawing; overlap and `stale`; suggestions fill and do not save; a change reaches an open screen; a doctor sees own; «صحيح» closed until the clip has played; the keyboard; axe and RTL.
Estimated hand-written lines: ~4,500 (above ADR-0032 by the owner's choice).

## From A-10-01
Boards `A10Voice`, `A10CallLog`, and on the admin canvas `A10VoicePacks`, each with its tablet and phone.

## Stopped at
Built (2026-12-24).

## Decisions
All by Claude (delegated).
- **The page keeps a patch, not a copy**: what somebody else saves reaches the open page by itself. Where this page changed nothing it is taken; where both changed, «عدّلها غيرك» shows both and nothing of theirs is lost either way. A change of theirs that alters nothing on the page is saved over without a question.
- **A room is sent only when its phrase was set or found right here**, because the server drops «تغيّر اسم الغرفة» for a room it is sent.
- **Offline, «سجل النداءات»** is what this device did (waiting, sent, or already read as this member's calls), never another device's.
- **«خطأ» on a clip clinics hear now** asks first, from the player as from the list: it stops the clip everywhere. Also in a newer version under review, for a sound kept from the published one.
- **Offline the unheard filter is closed**: this device cannot tell what was heard, so it never says «كل النداءات سُمعت».
- **Another branch chosen over unsaved changes** asks first, as leaving the page does.
- **Links**: the log and «إعدادات الصوت» stand under the screens on «الدور اليوم», «سجل نداءاتي» on «دوري», «إعدادات الصوت» on «الشاشات».
- **The listener's name** stays in the page's memory for the session, never in storage.

Different from the drawings, for the owner to know:
- Publishing, returning to a version and stopping a clip ask once and take no reason: the API records who and when.
- The pack is one `.tar` of up to 20 MB as `pnpm voice:pack` writes it, not a zip.
- «ما الخطأ؟» stays on the page and goes out as a third column of the downloaded list; the API keeps «خطأ» only.
- The volume moves in tens. «عدّلها غيرك» says when, not who: the contract has no name for it. A published version shows its date without its publisher, and its count of screens without a total.
- A call the second window spoke without internet is listed offline as «waiting to be sent», without what the window did; its result comes with the connection.
- The call log is gathered under the number on a tablet too: beside the menu the table's columns were too narrow.

## Evidence
| Criterion | Proven by |
|---|---|
| 25, 27, 36, 38, 39 (rules) | `packages/web-shell/test/a10v-draft.test.ts`: the patch, what is sent, overlap over midnight, the new period, the lines of «عدّلها غيرك» |
| 25–30, 36–39 | `a10v-settings.test.tsx`: every state; a suggestion fills and saves nothing; overlap closes the save; `stale` both ways and without a question; no pack, nobody speaks, offline, support, another role, a plan without voice |
| 24, 42 | `a10l-log.test.tsx`: each result and its reason, totals, unheard only, pages, a doctor's own, voice off, this device's calls offline |
| 9–11, 35, 43, 44 | `a10p-review.test.tsx`: «صحيح» closed until the clip sounded to its end, a stop is not an end, the keys (Arabic digits too), a mark that did not arrive, stopping a live clip |
| 8, 10, 11, 45 | `a10p-packs.test.tsx`, `a10p-upload.test.tsx`: versions, publishing, returning, chunks that go on after a cut, refusals, the machine's checks |
| Answers | `a10v-contract.test.ts`: every fixture parses with its contract |
| Real backend | `e2e/tests/clinic-web-a10-settings.spec.ts`: rooms prepared before a pack; a refused pack, a good one heard by keyboard and published; a change reaches another open page; `stale`; the log. axe in light and dark at 390, 768 and 1280 px |
| 29 | [voice-screens.md](../process/voice-screens.md) |

## Notes for the next session
- A call that only sounded its chime counts as heard (`HEARD_OUTCOMES`, A-10-03), while the drawing lists it among the unheard. The API stands until a clinic says otherwise.
- The set-up steps still need one proof on a box sold locally: the sound returning by itself after a power cut (`voice-screens.md`, step 3).
