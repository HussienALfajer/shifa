# A-10 screen-to-API contract

Status: Final for A-10-02 to A-10-05. Drawn in [A-10-01](../../slices/A-10-01-design-and-screen-contract.md) and approved by the owner 2026-12-24 · Date: 2026-12-24 · Owner: product owner
Companion of [spec A-10](A-10-voice-calling.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-05's contract](A-05-screen-contract.md) hold unchanged: one row per screen and state, keys not Arabic text, server time, stale writes with `expectedUpdatedAt`, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 5xx), which are not repeated here. What A-10 adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-10-01 slice file; "criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row, A-10-02 or A-10-03. A UI slice is named only for client behaviour.
- **One voice document per branch**: switch, repeat, volume, periods, room phrases and each screen's sound are read and saved together against one `updatedAt`. The page has one «احفظ», so two people can never save halves that contradict each other.
- **No patient name, anywhere**: not in clips, keys, signals, the screen read, results or the log.
- **Entitlement off** (`queue.voice`): every `/queue/voice` route answers 403 `feature_unavailable`, the screen read carries `voice: null`, and the tab, the sound states and the log link are not shown.
- **The word "heard"** means the device reported that it played the sound. Whether the TV's own volume was up is known only by ear; the setup notes say so.
- **Signals** gain `{ kind: "voice", version }` on the screen's channel and `{ kind: "call_result", callId }` on the staff channel; both only tell the reader to read again.

### Shared shapes
- **`VoiceSettings`**: `enabled`, `times` (1, 2), `volume` (10–100, step 10), `periods[]` (0–4: `from`, `to` as `HH:mm`, `volume` or null for «صامت»), `rooms[]` (`roomId`, `name`, `doctorName` or null, `phraseKey` or null, `suggestedKey` or null, `renamedFrom` or null, `sharedWith[]` other rooms with the same phrase), `screens[]` (`screenId` or null for the reception's window, `name`, `speaks`, `correction` −50…+50, `sound`), `updatedAt`, `allowed[]`.
- **`SoundState`**: `state` (`on`, `blocked`, `downloading`, `quiet`, `muted`, `show_only`, `off`, `unknown`), `percent` (downloading), `until` (quiet, muted), `silentSince` (null, or the first call not heard since the last one heard; improvement 4), `packVersion`.
- **`CallResult`**: `screenId` or null (the reception's window), `screenName`, `result` (`voice`, `partial`, `chime`, `silent`, `missed`), `reason` (null, `blocked`, `quiet`, `muted`, `show_only`, `clip_missing`, `clip_stopped`, `undone`, `late`, `voice_off`), `at`. The reception's window has no name here nor in `VoiceSettings`: `screenId` and the name are both null and the client says «نافذة الاستقبال» (A-10-03).
- **`CallConfirm`** on a call: `state` (`waiting`, `heard`, `unconfirmed`, `not_expected`), `results[]`, `confirmBy` (server time, 15 s after the call), `cause` when unconfirmed (`offline`, `blocked`, `no_answer`) so that the notice names the remedy. `not_expected` when no screen ought to speak now (gap 6). The whole is null when voice is off or the last call is not of the patient in the room (A-10-03).
- **`PackHead`**: `id`, `version` (`2026.1`), `state` (`checking`, `failed`, `in_review`, `ready`, `published`, `superseded`), `clipCount`, `bytes`, `uploadedAt`, `uploadedBy`, `publishedAt`, `updatedAt` (what a change expects), `progress` (four groups `base`, `destinations`, `low`, `high`, each `approved`, `total`, `wrong`), `screens` (how many run it; improvement 9), `allowed[]` (`review`, `publish`, `restore`).
- **`Clip`**: `key` (`n.213`, `d.clinic.3`, `chime`, `look`), `group`, `text`, `sha256`, `ms`, `mark` (null, or `verdict` `right`/`wrong`, `reviewer`, `at`, `kept` when carried over by hash), `usable`.
- **`PlayList`** (`packVersion`, `clips` map of key → `sha256`, `ms`, for usable clips only).

## Drawings
"Shifa Screens · Clinic web", page "Proposals": `A10Voice`, `A10Board` (with `A10QueueCard`), `A10MyQueue`, `A10Screens`, `A10CallLog` (desktop, `…Tablet`, `…Phone`; `A10MyQueue` has no desktop width of its own), `A10Tv`, `A10Tv720`, `A10SheetComponents`. "Shifa Screens · Admin web": `A10VoicePacks`, `A10VoicePacksPhone`.

## Contract

### «الصوت» (`A10Voice`)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`first`, `on`, `noScreen`, `noPhrase`, `renamed`, `twoScreens`, `quietNow`, read-only) | `GET /queue/voice` (new) | `branchId` | `settings` (`VoiceSettings`; defaults before the first save), `phrases[]` (`key`, `text`, `group`), `pack` (null, or `version`), `now` (`volume` or null, `source` `general`/`period`/`mute`, `until`) | `pack: null` → «الأصوات قيد المراجعة»; the switch stays closed | `queue.setup.manage`; support reads | A-10-03 |
| Suggestion per room, take all (gap 3, improvement 3) | the read above | | `suggestedKey`; the page fills the fields, nothing is saved before «احفظ» | | as above | A-10-03 |
| Save (`dirty`, `saving`, `saved`) | `PUT /queue/voice` (new) | `branchId`, `expectedUpdatedAt` (null at the first save), `enabled`, `times`, `volume`, `periods[]`, `rooms[]` (`roomId`, `phraseKey`), `screens[]` (`screenId`, `speaks`, `correction`) | the read's answer; signal `voice` to every screen of the branch (within 5 s, criterion 27); one audit row | 409 `stale` with the server's document → «عدّلها غيرك», what was typed is kept beside it; 409 `no_pack`; 400 `validation_failed` `reason: periods_overlap`, `period_empty`, `too_many_periods`, `unknown_phrase`, `unknown_room`, `unknown_screen` → at the field | `queue.setup.manage` | A-10-03 |
| Overlap while typing (`overlap`) | none | | the shared function `voicePeriods` in `@shifa/contracts` answers in the page and on the server | «احفظ» is disabled, both periods are marked | | A-10-03 |
| «استمع» to a phrase or a full call (improvement 1) | `GET /queue/voice/clips` (new) and the clip route | `branchId` | `PlayList`; the browser composes the call with the same function as the TV | 409 `no_pack` → the buttons are disabled with the reason | `queue.view` | A-10-02 |
| Room renamed (`renamed`) | the save above | `rooms[]` with the phrase kept or changed | `renamedFrom` clears | | as above | A-10-03 |

### «الدور اليوم», «دوري» and «الشاشات» (`A10Board`, `A10QueueCard`, `A10MyQueue`, `A10Screens`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Card: waiting, heard, «لم يؤكَّد سماع النداء» | `GET /queue/today`, `GET /queue/mine` (A-05) | | the current call (`lastCall`) gains `confirm` (`CallConfirm`), and `callId` and `phraseKey` for the reception's own window (A-10-03) | the 15 s are counted from server time; without a result the page turns to «لم يؤكَّد» by itself and reads again; a late result, the next call or a heard recall ends it; the alert above the cards follows the same field | `queue.view` | A-10-03 |
| «إعادة نداء» in the notice | `POST /queue/:queueId/recall` (A-05) | unchanged | a new call id, so a new `confirm` | 429 `recall_too_soon` as today | `queue.manage` or the doctor's own | A-05 |
| Screens strip and «الشاشات»: sound, download, last result | `GET /queue/screens` and the strip's part of `GET /queue/today` | | `QueueScreen` gains `sound` (`SoundState`), `lastCall.result`; the board gains `voice` (`enabled`, `mutedUntil`, `windowSound`; at A-10-03 also `mutedByName` and `window`, what the reception's window needs to speak) | `sound: unknown` for a screen that never reported | as today | A-10-03 |
| Alarm «شاشة بلا صوت منذ…» (improvement 4) | the same read | | `silentSince` | ends by itself with the next `voice`, `partial` or `chime` | `queue.view` | A-10-03 |
| «اكتم الصوت», «أعد الصوت» (improvement 5) | `PUT /queue/voice/mute` (new) | `branchId`, `minutes` (15, 30, 60) or `restOfDay`, or `off` | `mutedUntil`; signal `voice`; one audit row | 409 `voice_off`; 403 for a doctor held to their own queue (A-10-03) | `queue.manage` | A-10-03 |
| «اختبار الصوت» | `POST /queue/screens/:id/test` (A-05) | `sound: true` | 202; the TV shows «اختبار», plays the chime and «الرقم واحد» at the general volume (gap 8) and reports `sound` | 409 `screen_offline`, `voice_off`, `muted`, `no_pack`; with `sound` 403 for a doctor held to their own queue (A-10-03) | `queue.manage` | A-10-03 |

### «سجل النداءات» (`A10CallLog`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List, a doctor's calls, unheard only, empty, filtered empty | `GET /queue/calls` (new) | `branchId`, optional `memberId`, `unheard`, `cursor` | `items[]` (`callId`, `at`, `ticketNumber`, `destination`, `doctorName`, `calledBy`, `kind` `call`/`recall`, `undone`, `state` as in `CallConfirm` (A-10-03), `results[]`), `timeZone`, `summary` (`calls`, `heard`, `unheard`, `recalls`; improvement 6), `voiceEnabled`, `nextCursor` | today in the branch's time zone only (gap 9); a doctor without the board's right is held to their own calls, whatever `memberId` says | `queue.view` | A-10-03 |
| Offline | none | | the calls this device made and its own window's results, from the offline store | «سجل بقية الأجهزة يحتاج الإنترنت» | | A-10-04 |

### The waiting-room screen (`A10Tv`, `A10Tv720`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Start, reconnect, change of settings | `GET /screen/state` (A-05) | | gains `voice`: null, or `packVersion`, `speaks`, `times`, `volume` (corrected, 10–100), `periods[]` (corrected), `mutedUntil`; each of `lastCalls[]` gains `phraseKey` or null, `undone`, `reported` (also true for a call an offline device brought in late: not spoken) | `voice: null` → the screen works as in A-05 | screen token | A-10-03 |
| Pack download (`downloading`) | `GET /screen/voice/clips` (new) | | `PlayList`; the device compares hashes and fetches what changed | 304 with the list's `ETag`, which also changes when a clip is stopped or approved; 409 `no_pack`; a failure is retried, the screen goes on with what it has | screen token | A-10-02 |
| One clip | `GET /voice/clips/:sha256` (new) | | the audio, cached for good | 404 when the published version does not hold it or it was stopped; 429 | public, rate-limited: product audio without clinic or patient | A-10-02 |
| A call is spoken; three together; recall; no phrase; missing clip | none: composed on the device | | `lastCalls[]` with `at` (server time) and the shared function `announcement()` | fallback order of criterion 16 | | A-10-04 |
| Result and sound state | `POST /screen/voice/results` (new) | `results[]` (`callId`, `result`, `reason`, `at`), `sound` (`SoundState` without names) | 202; signal `call_result` to staff | a second result for one call is ignored; a call this screen does not show → ignored and counted; 429 | screen token | A-10-03 |
| «اضغط لتفعيل الصوت», awake, quiet, muted | none | | client behaviour; the state goes out with the route above | | | A-10-04 |
| The reception's window (tier 1) | `GET /offline/snapshot` (A-05) | | gains the same `voice` part and `PlayList`; once either the voice or a phrase changes, `GET /offline/changes` answers 410 and the device takes a new one (A-10-03) | the window speaks from the stored pack with no internet, also when its switch says «تعرض فقط» (gap 12) | reception's session | A-10-03 |
| Its results | `POST /queue/voice/results` (new) | `branchId`, `results[]` (`callId` or the offline command's id), `sound` | as the screen's | sent every 60 s while the window is open, results or none (A-10-03); after going offline, sent after `POST /offline/commands`; lost ones never block a call | `queue.manage` | A-10-03 |

### «حزم الصوت» (`A10VoicePacks`, admin web)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Versions (`none` and all) | `GET /platform/voice-packs` (new) | | `items[]` (`PackHead`) | | super admin | A-10-02 |
| Upload (`upload`, `checking`, `failed`) | `POST /platform/voice-packs/uploads`, `PUT …/uploads/:uploadId/chunks/:offset`, `POST …/uploads/:uploadId/commit` (new; changed at A-10-02: pieces of 1 MB, 20 MB at most, so a slow line gets it through; a lost connection goes on from `offset`) | `size`, `sha256`; the bytes; none | `uploadId`, `chunkSize`, `offset`; `offset`; 202 `PackHead` in `checking`; the read then gives `checks[]` (`key`, `problem` `missing`, `hash`, `format`, `length`, `clipping`, `silent`, `loudness`) | 409 `offset_mismatch` with the `offset` to go on from; 404: the upload ended (another one started, a day passed), start again; at the commit, which ends the upload: 400 `checksum_mismatch`, 400 `not_a_pack`, 409 `version_taken` (a version whose check failed may be sent again) | super admin | A-10-02 |
| Listening list, filters | `GET /platform/voice-packs/:id/clips` (new) | `mark` (`waiting`, `wrong`, `right`, `all`), `cursor` | `items[]` (`Clip`), counts per filter | | super admin | A-10-02 |
| Play a clip under review | `GET /platform/voice-packs/:id/clips/:key/audio` (new) | | the audio | | super admin | A-10-02 |
| «صحيح», «خطأ» | `PUT /platform/voice-packs/:id/clips/:key/mark` (new) | `verdict`, `sha256`, `playedToEnd`, `reviewer` | `clip` (`Clip`), `pack` (`PackHead`) | 409 `not_played` («صحيح» only); 409 `stale` (another hash); 409 `not_ready` (checking or failed); a failure keeps the mark on the page with «أعد المحاولة» | super admin | A-10-02 |
| Publish | `POST /platform/voice-packs/:id/publish` (new) | `expectedUpdatedAt` | `PackHead`; signal `voice` to every connected screen | 409 `not_ready` with `missing`, the count of clips not yet «صحيح»; 409 `stale`, also for an earlier version, which only returns; repeated on the published one: the same answer | super admin | A-10-02 |
| Stop a clip already published (gap 11) | the mark route with `wrong` | | `usable: false` at once; screens drop it at their next read | | super admin | A-10-02 |
| Return to the previous version | `POST /platform/voice-packs/:id/restore` (new) | `expectedUpdatedAt` | `PackHead` | 409 `not_restorable`; 409 `stale` | super admin | A-10-02 |
| List of wrong clips (improvement 8) | the clips read with `mark=wrong` | | the page writes a text file the generator reads | | super admin | A-10-02 |

## Existing API met by these screens
| Found | Why it matters | Decision |
|---|---|---|
| `lastCalls[]` of `GET /screen/state` says the room's label but not its id or phrase, and drops an undone call silently | The device cannot choose a clip, nor know that a waiting call was withdrawn | `phraseKey`, `undone` and `reported` added; A-10-03 |
| `lastCalls` holds five calls | Six calls in one second would lose one | The read returns every call under 60 s old as well; the strip still draws five; A-10-03 |
| `POST /queue/screens/:id/test` answers the same with or without sound | Reception must know which test was made | optional `sound`; without it the A-05 test stays; A-10-03 |
| `screen.status` is `online` when the device reads, whatever its sound does | A silent screen looked healthy | `sound` beside it; `status` keeps its meaning; A-10-03 |
| Recall makes a new call row | Already right: each has its own result | none |
| Staff channel has `screens` and `queue` signals only | The card must turn to «سُمع» without a reload | `call_result`; A-10-03 |
