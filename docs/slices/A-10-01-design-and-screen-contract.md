# A-10-01 Design slice: every voice-calling screen and the screen-to-API contract

Status: Done (#327, 2026-12-24) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-10-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-10](../specs/scheduling/A-10-voice-calling.md), section "Screens" (all of it), criteria 1–29 as seen on screen · Requirements: VOX-01, VOX-02, VOX-05, VOX-06, VOX-09 to VOX-20, VOX-24, VOX-25, VOX-27, VOX-29 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0053, ADR-0056, ADR-0059, OD-264, OD-270 to OD-272

First slice of A-10: nothing of A-10 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-10 screen in Play, keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written [screen-to-API contract](../specs/scheduling/A-10-screen-contract.md) that A-10-02 and A-10-03 build and A-10-04 and A-10-05 draw from.

## Plan
One checkpoint: the feature is small beside A-08, and most screens are approved A-05 screens with sound added.
1. Research (ADR-0053), then every board with the Shifa Design System: real bundle components, `--shifa-*` tokens, RTL, light and dark, 1440 / 1024 / 390, the TV at 1920×1080 and 1280×720, synthetic names, every state in the state panel; then the `critic` agent.
2. Contract with the existing API these screens meet; gaps; improvements with source, lines and slice; missing components on their own sheet.
3. Re-estimate; the owner approves the count before A-10-02 starts.

Tests written first: none (no code). Proof: the owner's approval, the contract reviewed against the spec.
Estimated hand-written lines: ~600 in the repository.

## Stopped at
Done. The owner approved every screen on 2026-12-24 with all gap answers ف1–ف12, improvements 1–9 and five slices. They are criteria 2, 22 and 26 (amended) and 30–45 of the spec, the contract is final, and A-10-02 to A-10-05 have slice files. Next: A-10-02.

## What is drawn
Page "Proposals" of "Shifa Screens · Clinic web", below everything already there: `A10Voice` «الصوت», `A10Board` «الدور اليوم» with its source `A10QueueCard`, `A10MyQueue` «دوري», `A10Screens` «الشاشات», `A10CallLog` «سجل النداءات» (tablet and phone beside them), `A10Tv`, `A10Tv720`, `A10SheetComponents`. On "Shifa Screens · Admin web": `A10VoicePacks` and its phone. The A-05 boards are copied, not changed. Drawings are silent: the text shows what the hall would hear.

Spec gaps answered on the drawing (amber «ف»); approved, they are criteria 30–36 or amend the criterion named:

| # | Gap | Answer drawn | Touches |
|---|---|---|---|
| ف1 | What the first switch-on needs | Nothing: it speaks at once; a room without a phrase says «انظر إلى الشاشة» | Criterion 25; A-10-03 |
| ف2 | The ready list has no chairs, though A-04 rooms include «كرسي 1» | 64 phrases: clinics 1–20, rooms 1–20, chairs 1–10, 14 places | Amends criterion 2; A-10-02 |
| ف3 | An exact match never suggests: clinics write «العيادة 3», the phrase is «العيادة رقم 3» | The word «رقم» is ignored in the comparison | Amends criterion 2; A-10-03 |
| ف4 | Which screens speak at first; the reception's second window | The first paired screen speaks, later ones show only until changed; «نافذة الاستقبال» is one row of the branch | Criterion 26; A-10-03 |
| ف5 | Size of the per-screen correction | −50 to +50 in tens; the result is held between 10 and 100 and shown | Criterion 26; A-10-03 |
| ف6 | When «لم يؤكَّد» would be a false alarm | Only when a screen ought to speak now, not in quiet time, muted or off; ends on a recall, the next call or a late result | Amends criterion 22; A-10-03 |
| ف7 | Where a doctor opens the log | From «دوري» | Criterion 24; A-10-05 |
| ف8 | Sound test in quiet time | Plays at the general volume | Criterion 23; A-10-03 |
| ف9 | Older days in the log | Today only, as the spec's word; said on the page | Criterion 24; A-10-03 |
| ف10 | Who the reviewer is | Name typed once a session, kept with every mark; the last mark counts | Criterion 9; A-10-02 |
| ف11 | A wrong clip found after publishing | Marked wrong, it stops at once (chime with the flash); the correction is a new version | Criteria 10, 11; A-10-02 |
| ف12 | A second window left on «show only» would be silent when the internet drops (criterion 19) | It speaks by itself while the internet is down, whatever its switch says | Amends criterion 26; A-10-03, A-10-04 |

Improvements (blue numbers), all kept by the owner, criteria 37–45:

| # | Improvement | Source | Adds | Lines | Slices |
|---|---|---|---|---|---|
| 1 | Hear a full call in the browser at the chosen volume | [RN-15]; a TV test disturbs the hall | none (clip route exists) | ~60 | A-10-05 |
| 2 | A day bar with the volume per hour and what applies now | Claude's own | none | ~90 | A-10-05 |
| 3 | Take all suggestions at once | Speed at set-up [RN-11] | none | ~20 | A-10-05 |
| 4 | An alarm on the board while a speaking screen has had no sound, since when | [Screen monitoring](https://www.screenly.io/features/monitoring/), [alerts](https://playsignage.com/support/alerts); calls that go unheard ([Hong Kong hospital study](https://www3.ha.org.hk/haconvention/hac2014/proceedings/downloads/SPPE789.pdf)) | one field | ~70 | A-10-03, A-10-04 |
| 5 | Mute from reception for 15, 30, 60 minutes or the day; it returns by itself | Claude's own: prayer, a sleeping child | one route, one column | ~150 | A-10-03, A-10-04 |
| 6 | Totals of the day and «ما لم يُسمع فقط» | Proof of play in signage products | totals in the answer | ~60 | A-10-03, A-10-05 |
| 7 | The next clip plays by itself while reviewing | [Audio review shortcuts](https://intercom.help/wipster-support/en/articles/6230018-keyboard-shortcuts); 366 clips | none | ~20 | A-10-05 |
| 8 | Download the list of wrong clips for the generator | Claude's own | none | ~30 | A-10-05 |
| 9 | How many screens run each version | Player management in signage products | one count | ~40 | A-10-02 |

The links rest on search summaries; the pages were not read in full. [RN-15] found no vendor that documents volume by hour or confirmation of each call.

**New components** on `A10SheetComponents` with every state: SoundState, VolumeSlider, PlayButton, CallConfirm; and eight icons of the same set (Solar Broken) missing from the bundle: volume-loud, volume-small, volume-cross, play, pause, stop, upload, restart.

## Re-estimate
Few and large, as the owner asked for A-08 (OD-264); above the size budget of ADR-0032 and built and reviewed part by part. The owner approved the count on 2026-12-24.

| Slice | What it does | Tier | Lines |
|---|---|---|---|
| A-10-02 | The voice pack: generator with number wording and sound checks; upload, review, publish, stop, restore; the clip routes | T0 | ~5,000 |
| A-10-03 | Settings, phrases, per-screen sound, mute; the screen read; results and confirmation; the log; the entitlement; isolation | T0 | ~5,500 |
| A-10-04 | UI code 1: the four components; the TV and the second window speak (queue, storage, fallback, awake, offline); card, strip, «دوري», «الشاشات» | T0 | ~6,000 |
| A-10-05 | UI code 2: «الصوت», «سجل النداءات», admin «حزم الصوت»; set-up notes | T1 | ~4,500 |

02 then 03 (both change the schema); 04 and 05 can run together once 04's components are merged. A real pack needs the owner's computer to generate it and about 25 minutes of a native speaker's listening before a clinic hears it; the code does not wait for either.

## Evidence
- Owner's approval 2026-12-24 (decision card): all drawings, gap answers, improvements and the count
- Critic: one round, ten findings, all fixed: the unheard call could be missed below the fold (now an alert at the top that stays while scrolling, cards in their usual order); a recall offered where it cannot help (now worded by cause, with «افتح نافذة الاستقبال»; the warning stays until a result); the second window silent offline (ف12); board, strip, totals and log that disagreed; a false count of reviewed clips; a TV that looked healthy while cut off; the current tab off screen on a phone; small controls; notes written as product text. Not taken: the place of the TV's «غير متصل» chip, which is A-05's approved drawing
- Local renders of all 242 board states without page errors, unfilled holes or overflow. The canvas viewer itself could not be checked from the session

## Notes for the next session
The drawings live in the owner's account, not in the repository.
