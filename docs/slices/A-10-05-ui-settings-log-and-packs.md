# A-10-05 UI code 2: «الصوت», «سجل النداءات» and «حزم الصوت»

Status: Planned · Tier: T1 · Branch: `feat/A-10-05-ui-settings-log-and-packs` (a project thread uses its own)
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
Not started.

## Notes for the next session
None.
