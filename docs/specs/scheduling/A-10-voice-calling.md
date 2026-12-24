# Spec A-10: voice calling in the waiting room

Status: Approved by the owner 2026-12-24 (OD-270 to OD-272); criteria 2, 22 and 26 amended and 30–45 added at [A-10-01](../../slices/A-10-01-design-and-screen-contract.md), approved the same day · Date: 2026-12-24 · Risk tier: T0 (tenancy/RLS, migration, device-token routes, a platform publishing step) · Owner: product owner
Builds on [A-05](A-05-queue-and-reception-day.md) (queue, calls, screens, offline reception), [A-04](A-04-appointments.md) (rooms) and [A-02](../platform/A-02-settings-entitlements-console.md) (entitlements, settings, admin web), all merged. Domain: [voice-calling](../../domain/voice-calling.md). Decisions: ADR-0015, ADR-0020, ADR-0037, ADR-0047, ADR-0053; OD-11, OD-50, OD-51, OD-167, OD-270 to OD-272.

## Goal
When reception or the doctor presses «التالي», the waiting-room screen says it in clear Arabic: a chime, «الرقم خمسة عشر», «إلى العيادة رقم اثنان». The sound is made and checked by a person before any clinic hears it, is stored on the screen, and keeps working when the internet drops. Reception sees whether each call was heard. No patient's name is ever spoken.

Requirements: VOX-01, VOX-02, VOX-05, VOX-06, VOX-09 to VOX-18, VOX-19 and VOX-20 (sound), VOX-24, VOX-25, VOX-27 (repeat, volume), VOX-29. VOX-07 is replaced by ready phrases (OD-270). VOX-22 and VOX-23 were built in A-05. Not in A-10: VOX-03, VOX-08 and VOX-28 (names, OD-270), VOX-04 (Turkish, OD-271), VOX-21 (Later), VOX-26 (the patient's push: A-09 and A-11).

## User stories
- Doctor → «التالي» in room 2 → the TV plays the chime, «الرقم خمسة عشر، إلى العيادة رقم اثنان», with 15 filling the screen.
- Receptionist → an old man did not hear → «إعادة نداء» → the same announcement again; the call log shows it was played twice.
- Receptionist → the internet drops → keeps calling; the second window on her PC still speaks.
- Receptionist → a patient says "I heard nothing" → the strip says «الصوت غير مفعّل على شاشة المدخل» → presses the button on that screen.
- Owner → chooses for each room what is said, a lower volume after 20:00, and which screen speaks.
- Super admin → listens to each number of a new pack, marks one wrong, has it made again, then publishes.

## Acceptance criteria
What is said (VOX-01, VOX-02, VOX-05, VOX-29)
1. An announcement is: chime (about 1 s), «الرقم {N}», «إلى {destination}». Numbers are whole recorded phrases, never assembled from parts.
2. The destination comes from a ready list of 64 phrases (OD-270): «العيادة رقم 1» to «20», «الغرفة رقم 1» to «20», «الكرسي رقم 1» to «10», and 14 places: «غرفة الفحص», «غرفة المعاينة», «غرفة الإجراءات», «غرفة الضماد», «غرفة التمريض», «غرفة التصوير», «المختبر», «الصيدلية», «الاستقبال», «المحاسبة», «الإدارة», «الطابق الأرضي», «الطابق الأول», «الطابق الثاني». The owner picks one per room. A room whose name matches a phrase exactly, after Arabic normalisation and in either digit form and with or without the word «رقم», is suggested, never set silently.
3. Numbers repeat between doctors, so a number is never spoken alone: a call to a room with no phrase, or with no room, says «الرقم {N}، انظر إلى الشاشة», and the screen shows the destination as today. The room list marks such rooms «بلا عبارة صوتية».
4. Never spoken: a patient's name, a doctor's name, a specialty or anything clinical. The screen read gains no such field.
5. An announcement plays once, or twice if the branch chooses (1 s between). A recall plays the same announcement again.
6. A provisional offline number is spoken as the number the screen shows.

Voice pack (VOX-06, VOX-09, VOX-10; OD-272)
7. A pack is a version made once for all clinics by self-hosted SILMA (ADR-0037) on the owner's machine: the chime, numbers 1–999, the destinations and «انظر إلى الشاشة». It has a manifest (clip key, SHA-256, length, text, engine and weight versions). Production never runs speech generation, and clinics only download.
8. Every clip is levelled to one loudness, trimmed of silence, and checked by machine for length, clipping and emptiness before a person hears it.
9. In admin web a super admin uploads a pack, then a native speaker's result is recorded per clip: «صحيح» or «خطأ», with the reviewer's name and date. Playing a clip to its end is required before «صحيح».
10. A pack is published only when all destinations and numbers 1–300 are «صحيح» (OD-272). Numbers above 300 become usable as each is approved. A number not approved plays the chime only, with the flash.
11. A published version never changes: a corrected clip makes a new version, which keeps the review of clips whose hash did not change. The super admin can return to the previous version.

On the screen (VOX-11 to VOX-18)
12. The screen (`/tv`, both tiers) stores the whole pack on the device, checks each file's hash, compares the manifest at start and on each reconnection, and downloads only what changed. It switches version only when the new one is complete and nothing is playing. A pack is under 8 MB.
13. Sound and flash start together, within 2 s of the press on a LAN and within 1 s in tier 1. The flash stays for the announcement and at least 8 s; when another call waits, it ends with the sound, at least 4 s.
14. Calls play one at a time in order, 1.5 s apart. A call is never played twice for one call id, and one older than 60 s is not played; it stays in «آخر النداءات».
15. A call undone with «تراجع» before its turn is dropped. One already playing finishes.
16. A missing or damaged clip falls back in order: the number with «انظر إلى الشاشة», then chime, then flash alone. The fallback is reported (criterion 21), and the clip is downloaded again.
17. Where the browser blocks sound, the screen shows «اضغط لتفعيل الصوت» with the numbers still visible, until one press. Fully Kiosk and Chrome with the autoplay option need none.
18. The screen stays awake (Wake Lock, taken again when the page is visible).
19. Tier 1: the reception's second window speaks with no internet at all, also after a restart, once the pack was downloaded.
20. Tier 2 without internet cannot receive calls. Reception sees «غير متصلة» as today, with the advice to use the second window.

Reception and the log (VOX-24, VOX-25)
21. Each screen reports what happened to each call: `voice`, `partial`, `chime`, `silent` (sound blocked, muted or quiet time) or `missed` (too old), once per screen and call.
22. The screens strip adds the sound state per screen: «الصوت يعمل», «الصوت غير مفعّل», «ينزّل الأصوات 60%», «صامتة», and the last call's result. A call no speaking screen has confirmed after 15 s shows «لم يؤكَّد سماع النداء» on the card, with «إعادة نداء». It shows only when a screen ought to speak now (not in quiet time, muted or off) and ends with a late result, a heard recall or the next call.
23. «اختبار الصوت» plays the chime and «الرقم واحد» on one screen, marked «اختبار»; it is not a call and enters no log.
24. «سجل النداءات» lists the branch's calls of today: time, number, destination, doctor, who called, call or recall, undone, and each screen's result; filtered by doctor. It holds no patient name. A doctor sees their own calls.

Settings (VOX-15, VOX-27)
25. Per branch: voice on or off (off until the owner turns it on), once or twice, the general volume (10–100%), and up to four daily periods with their own volume or «صامت»; periods may cross midnight and may not overlap. Outside them the general volume applies. «صامت» keeps the flash.
26. Per screen: speaks or shows only, and a volume correction of −50 to +50 in tens, the result held between 10 and 100. The first screen paired speaks; later ones show only until the owner changes them. The reception's second window is one row of the branch. When two screens of a branch speak, the page says that two in one room are heard as an echo.
27. Changes reach connected screens within 5 s without a reload. Settings are edited against `updatedAt` (409 `stale`) and audited.
28. Voice calling is the entitlement `queue.voice`, on in all three plans. Switched off, screens work as in A-05 and the settings are hidden.
29. The settings page says that the voice is computer-made. Setup notes cover the TV's own volume, Fully Kiosk's start after a power cut, and Chrome's autoplay option.

From the drawings (A-10-01, approved 2026-12-24)
30. Voice can be switched on before any room has a phrase; such rooms follow criterion 3. It cannot be switched on before a pack is published; the rooms can be prepared.
31. The second window speaks while the internet is down, whatever its switch says, and returns to the switch when the internet is back.
32. The notice of criterion 22 names the cause and the remedy: screen disconnected (call the patient yourself, or open the second window), sound blocked (press the screen once, then recall), no answer. The same alert stands above the cards on «الدور اليوم» and stays while scrolling.
33. «اختبار الصوت» in quiet time plays at the general volume. While voice is off or muted for the branch it is refused with the reason.
34. A clip of a published pack marked «خطأ» stops at once on every screen at its next read: the chime with the flash. The pack's version does not change; the correction is a new version.
35. The reviewer's name is typed once a session and kept with every mark; the last mark counts.
36. The same phrase on two rooms, and a phrase on a renamed room, are marked for the owner to check; neither is refused.
37. The owner hears a phrase, or a full call at the chosen volume, from the browser before saving.
38. The page shows the day's volume per hour, and what applies now and why.
39. All suggestions can be taken at once; nothing is saved before «احفظ».
40. While a screen that ought to speak has had no sound, the board says so and since when.
41. Who holds `queue.manage` beyond their own queue (owner, receptionist, assistant) mutes the branch for 15, 30 or 60 minutes or the rest of the day. It returns by itself, can be ended early, shows who muted it, and is audited. The flash stays.
42. The log gives the day's totals (calls, heard, not heard or not confirmed, recalls) and a filter «ما لم يُسمع فقط». The doctor opens it from «دوري».
43. While reviewing, the next clip can play by itself after each mark.
44. The wrong clips of a pack download as a list the generator reads.
45. Each version shows how many screens run it.

## Edge cases
- Three doctors press «التالي» in the same second: three announcements in order; the third starts well inside 60 s.
- The page reloads in the middle of a call: a call under 60 s old that this screen has not confirmed plays once from the start.
- The TV's clock is wrong: age is measured by the server's time (tier 1: the reception's), as in A-05.
- A room is renamed or archived: its phrase stays with the room's id; the owner is asked to check it on renaming.
- The device clears its storage: the screen works by flash and chime while it downloads again. The chime ships with the app.
- Only half the pack arrived before the internet dropped: numbers present are spoken; others follow criterion 16.
- A clinic on a pack version that is withdrawn moves to the current one at its next connection.
- A screen is revoked: its sound stops with its numbers.

## Offline
Tier 1 speaks offline (criterion 19). Calls made offline sync as in A-05; results from the second window are kept on the reception device and sent after them, and lost results never block a call. Settings, the log of other devices, and pack downloads need the network.

## Permissions
| Action | Key | Default roles |
|---|---|---|
| Voice settings, room phrases, per-screen sound | `queue.setup.manage` (exists) | owner; support session reads |
| «اختبار الصوت», mute the branch for a time | `queue.manage` (exists) | owner, receptionist, assistant |
| «سجل النداءات» | `queue.view` (exists) | as the board; doctor: own |
| Report a call's result, read pack and settings | screen token (exists) | that screen only |
| Upload, review and publish packs | super admin | super admin |

## Money, abuse and privacy
No money: no speech vendor and no bill. New tenant tables (voice settings, room phrases, call results) carry `tenant_id` with FORCE RLS and isolation cases; packs are platform data with no clinic or patient in them. A screen token reports only on calls its own screen shows; a second report for the same call changes nothing; reports are rate-limited. Uploaded audio is checked by content, type and size. Audited: settings, phrases, pack upload, review and publishing; a single played call is in the log, not the audit. No name, phone or file number is in audio, clip keys, signals, logs or the call log. Signals stay as in A-05 (`callId` only) and the screen composes the clips itself, so ADR-0015's exception for voice payloads is not used.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–6 | Unit tests of the clip list per call (every kind, no phrase, no room, twice, recall, provisional) and of the phrase suggestion; leak test of the screen read |
| 7, 8, 11 | Generator tests with a fake provider (CI never generates speech); number wording table for 1–999; manifest and loudness checks; frozen published version |
| 9, 10 | API tests: publishing refused while one required clip lacks review; approval above 300; kept review by hash. Owner's listening record in the slice file |
| 12, 16–19 | Playwright in Chromium: first download, changed clips only, damaged clip, half a pack, blocked sound and one press, reload with the network off, Wake Lock |
| 13–15 | Fake-clock tests of the audio queue (five calls in one second, duplicate, 61 s old, undone); Playwright latency from press to scheduled sound, both tiers |
| 20–24 | API tests: one result per screen and call, another screen's call refused, 15 s without a result, test excluded from the log, doctor sees own; browser test of the strip |
| 25–28 | Unit tests of the volume periods (midnight, edges, overlap refused); API tests of `stale`, audit, entitlement off; browser test: a change reaches an open screen |
| 30–33, 36–42 | API tests of the defaults, the refusals, the causes, the mute's end with a fixed clock, and the totals; browser tests of the alert, the second window with the network off and its return, and the day bar |
| 34, 35, 43–45 | API tests: a stopped clip leaves the play list, last mark wins, the count of screens; browser test of the review by keyboard |
| 29 | Notes in `docs/process/`; followed once on the owner's run |
| Tenancy | Isolation cases for each new table; route permission matrix |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; Playwright journeys against the real backend (call → sound → confirmed; offline call in the second window) |
| Pilot gate | A real TV box: sound without a press, start after a power cut, stored pack, stays awake, no audible gaps (OD-50); heard from the back of a real waiting room |

## Screens (inventory; drawn before the API, ADR-0047)
Clinic web, Arabic RTL, light and dark; desktop and 10-inch tablet, phone where named.
- **«الصوت»** (owner, beside «الشاشات»): on or off, once or twice, volume, periods, a phrase per room with «استمع», per-screen sound. States: off, on, rooms without a phrase, two speaking screens, no screen paired, no published pack, saving, stale, error, read-only.
- **Screens strip and «الشاشات»** (existing): sound state, download progress, last result, «اختبار الصوت».
- **Queue card and «دوري»** (existing; phone too): «لم يؤكَّد سماع النداء».
- **«سجل النداءات»** (from the board): list, filter, empty, loading, error, offline.
- **Waiting-room screen** (TV, dark; existing): press to enable sound, downloading, muted, quiet time, flash with sound, test.
Admin web: **«حزم الصوت»**: versions, upload with check results, listening and marking (keyboard: play, right, wrong), progress, publish, return to the previous version; states: none, checking, failed checks, in review, ready, published, error.

## Dependencies
[ADR-0059](../../adr/0059-voice-pack-made-once-ready-destinations.md) amends ADR-0020 and ADR-0037 (no speech generation in production, ready destinations) and records that ADR-0015's voice payload is not used.

Everything A-10 needs is merged; it waits for neither A-09 nor A-11. Only VOX-26 (push to the patient) needs them and is left to them. A-12 does not need A-10.

## Out of scope
Calling by name, doctors' names and free room text (OD-270); Turkish (OD-271); a choice of male or female voice (one approved voice, ADR-0037); music and messages between calls; calls from the billing desk; a LAN relay box (VOX-21); the patient's push (VOX-26); speech generated in production.

## Open questions
None.

## Sources
[RN-15 §1–§11], [RN-17 §12]; spike [S6](../../spikes/s6-voice.md). Read 2026-12-24: [Chrome autoplay for Web Audio](https://developer.chrome.com/blog/web-audio-autoplay) (sound stays suspended without a user gesture; popup windows are not covered, hence criterion 17 in both tiers); [Fully Kiosk features](https://www.fully-kiosk.com/docs/en/features/all) (start on boot is listed without the PLUS mark; to be proven on a real box); [SILMA TTS on PyPI](https://pypi.org/project/silma-tts/) (1.0.5 is the newest listed, the version S6 tested; its team says it cannot actively support it, one more reason to generate once and keep the files); a [comparison of open Turkish voices](https://www.ssdnodes.com/learn/open-source-turkish-tts-models-compared) (candidates with an Apache licence exist; none was heard or verified).
