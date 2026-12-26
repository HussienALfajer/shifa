# A-11b screen-to-API contract

Status: Final for A-11b-02 to A-11b-06. Drawn in [A-11b-01](../../slices/A-11b-01-design-and-screen-contract.md) and approved by the owner 2026-12-24 · Date: 2026-12-24 · Owner: product owner
Companion of [spec A-11b](A-11b-patient-app.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-08's contract](../clinical/A-08-screen-contract.md) and the three principals of [A-11a's](A-11a-screen-contract.md) hold unchanged, with the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 429, 5xx), which are not repeated here. A row that says "A-11a" uses that contract's route as it is. What A-11b adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-11b-01 slice file: gaps 1 to 22 are criteria 36 to 57, improvements 1 to 8 are 58 to 65, gaps 23 to 28 are 70 to 75. "Criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row, A-11b-03 or A-11b-04. A UI slice is named only for client behaviour.
- **The app's session** is the `patient` principal of A-11a held as a token in the phone's keystore, bound to the device, ending after 90 days without use. It opens the same `/patient/…` routes; what it books carries the source `app`, taken from the session, never from the body.
- **One clinic per transaction** (ADR-0063). A read over several clinics runs clinic by clinic; a clinic that fails is named in `unavailable[]` and the others show.
- **Two accesses.** A `ChartLink` opens appointments. A route marked "file" also needs `file: open`, checked at every request, and answers 404 otherwise.
- **Who is an adult** and the day someone turns 18 come from the chart's birth date, never from what the account says of the person; an estimated date takes the narrower access.
- **Says little.** A failed match, a wrong consent code and an ended one never say what was wrong. A closed file never says who closed it, when or why, and the other account gets no message about it (gap 4). Staff are named to a patient by role only.
- **Privacy.** Names, phones, birth dates, document kinds, codes, tokens and health answers are never in a URL (the file is filtered by kind on the phone), push payload beyond criterion 29, signal, log, crash report, span or audit row. Searches and codes go in a POST body. The check-in QR holds plain text read by the app's own camera, not a link.
- **Offline.** "Kept" marks what the encrypted store holds. Only confirm, cancel, a queue number's cancel and health answers wait for the line; each has a client `commandId` and is sent once. Everything else says that it needs a connection.
- **Every change to a clinic's rows by a patient** writes history or audit with `actorKind: patient` and ids only.
- **Realtime.** `GET /patient/realtime-token` opens one channel per live turn. Its signals carry no figures and no person: the app reads again. Without it, every 20 s.
- **Permission keys** (new): `patients.app_links.manage`, `clinical.release`, in `permissions[]` and as rows of the team screen's existing list; no new drawing.

### Shared shapes
- **`Person`**, **`MyAppointment`**, **`Hold`**, **`Proof`**, **`PublicDoctor`**, **`NextFree`**, **`Fee`**: A-11a's. `MyAppointment` gains `confirmed` (null, or `at`), `movedByClinic` (null, or `from`, `at`), `unavailable` (the clinic is suspended or left), `papers` (count), and `allowed[]` gains `confirm`, `check_in`, `directions`, `follow`.
- **`MyPerson`**: `Person` with `isHolder`, `minor`, `turns18On` (from 30 days before), `links[]` (`ChartLink`), `appointments` (count), `version`.
- **`ChartLink`**: `id`, `clinic` (`name`, `phone`), `since`, `file` (`open`, `needs_consent`, `closed`), `why` (`holder`, `child`, `consent`, or null), `consentAt`. `closed` and `needs_consent` differ only in the text shown; neither has a cause.
- **`FoundChart`**: `id` (opaque, for this account), `givenName`, `clinicName`, `state` (`free`, `linked`, `reception_needed`), `triesLeft`.
- **`Turn`**: A-11a's day read, with `state` also `passed`, `stopped`, `day_off`, `cancelled` (an appointment cancelled today answers this state, not an error); `room`, `shiftStartsAt`, `aheadEstimated`, `delayReason`, `note` (the clinic's words of A-05's delay or stop), `arrival` (null, `patient`, `staff`, or `undone`), `calls[]` (`at`), `estimate` (before arrival), `leaveAt` (improvement 2), `updatedAt`, `alerts` (`near`, `travelMinutes`), `allowed[]`.
- **`Paper`** (one line of the file): `id`, `linkId` (what the phone erases when that link closes), `kind` (`prescription`, `sick_leave`, `report`, `referral`, `summary`, `attachment`), `personId`, `clinicName`, `doctorName`, `date`, `isNew`, `state` (`valid`, `cancelled`), `replacedBy` (null when the patient may not see the newer one), `editedAt`.
- **`Release`** (what the doctor sees of one paper): `state` (`hidden`, `waiting_account`, `shown`, `withdrawn`), `how` (`by_itself`, `by_doctor`), `at`, `byName`, `openedAt` (of this version), `earlierOpenedAt`, `version`, `allowed[]` (`show`, `hide`, `edit`).
- **`AppLink`** (what the clinic sees of a link): `id`, `holderName`, `phoneTail` (3 digits), `relation`, `since`, `linkedBy` (`self`, or `staff` with name), `file` (as `ChartLink`), `consent` (null, or `at`, `way` `in_person`/`own_phone`, `byName`), `phoneChangedAt`, `version`, `allowed[]` (`record_consent`, `stop_file`, `end`).

## Drawings
["Shifa Screens · Patient app"](https://claude.ai/artifact/KxE57aZ5ZvMnZcPLJ8HLnU): `A11bStart`, `A11bHome`, `A11bFamily`, `A11bSearch`, `A11bDoctor`, `A11bBook`, `A11bAppointments`, `A11bLive`, `A11bNotify`, `A11bFile`, `A11bHealth`, `A11bInbox`, `A11bSettings`, `A11bSystem`, the small phone, large text and dark copies of the main ones, and `A11bSheetComponents`. "Shifa Screens · Clinic web", page "Proposals", under «A-11b»: `A11bAccount`, `A11bRelease`, `A11bIssue`, `A11bAppSettings`, `A11bDelete`, `A11bArrival`, `A11bIdentity` with their tablet and phone copies, and `A11bTv`.
States named `loading`, `error`, `offline`, `noPerm` and `support` follow the shared rules above and have no row of their own.

## Contract: the app

### Start (`A11bStart`)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Welcome, privacy (`welcome`, `privacy`, `full`) | `GET /public/privacy` (A-11a) | | `version`, `date`, `sections[]`; browsing without an account is improvement 3 | | public | A-11a-02 |
| New text (`reconsent`) | `GET /patient/session`, `PUT /patient/consent` (A-11a) | `privacyVersion` | `changes[]`; without it reading and deleting stay, booking does not | 409 `privacy_changed` | patient | A-11a-04 |
| Phone, code (`phone`, `phoneBad`, `code`, `codeLate`, `codeOther`, `codeHidden`, `codeExpired`, `codeStop`, `codeDown`) | `POST /patient/sign-in`, `GET /patient/sign-in/:id` (A-11a) | gains `device` (`model`, `appVersion`), `client: app` | `Proof`; `verified` answers the session token once, for the keystore | A-11a's; 429 `until`; 503 `verification_down` → reception | public, the same device | A-11b-04 |
| Reception's code (`claim`, `claimed`) | `POST /patient/sign-in/:id/claim` (new), then the sign-in read | | `code`, `qr`, `expiresAt` (10 minutes, once); reception confirms with A-09's `phone-claims` | 410 `code_expired` → a new one | the same device | A-11b-04 (service from A-09-02) |
| Birth year (`birth`, `birthWrong`, `newNumber`) | `POST /patient/sign-in/:id/birth-year` (A-11a) | `year` or `newHolder: true` | | 409 `year_wrong` with `attemptsLeft` | the same device | A-11a-04 |
| After three wrong years (`reception`, `claimId`; gap 27) | `POST /patient/sign-in/:id/identity-claim` (new), then the sign-in read | | `code`, `qr`, `expiresAt` (10 minutes, once). It opens the account only when reception's name and year agree with it; A-09's phone claim never does, because the phone is what a new holder of the number already has | 410 `code_expired`; three mismatches close it until the next day | the same device | A-11b-04 |
| An account that lost its number (`recover`; gap 27) | `POST /patient/account/recovery` (new), then its read | `oldPhone` | `code`, `qr`, `expiresAt`; on agreement the old account moves to the proven number, this empty one goes, every other device ends | 409 `account_in_use`; the answer never says whether the old number had an account | patient | A-11b-04 |
| Being deleted (`restore`; gap 17) | the sign-in read gains `next: restore`, on a new device only after the birth year; `newHolder` leaves the deletion running; `POST /patient/account/restore` (new) | `commandId` | `deletesOn`; until restored no other route answers; cancelled appointments do not return | 410 once erased → a new account | patient | A-11b-04 |
| Who you are (`me`) | `PUT /patient/persons/self` (new) | `name`, `sex`, `birthDate`, `expectVersion` | `MyPerson`; after the first save another name, sex or birth year turns every link opened as `holder` into `needs_consent`, until reception confirms the person | 400 `validation_failed`; 409 `stale` | patient | A-11b-04 |
| Files found (`found`) | `GET /patient/charts/found` (below) | | | | patient | A-11b-04 |
| Lock (`lock`) | none | | the phone's own lock, asked before medical pages; kept on the device | | | A-11b-05 |

### «الرئيسية» (`A11bHome`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Every state | `GET /patient/home` (new) | | `turns[]` (`Turn`, today), `upcoming[]` (`MyAppointment`, first 3) with `total`, `newPapers[]` (person, clinic; never the kind), `unread`, `consentNeeded`, `unavailable[]`; kept | the kept copy with its time | patient | A-11b-04 |
| Notifications off (`notifOff`) | none | | the phone's own state | | | A-11b-05 |

### «عائلتي» (`A11bFamily`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List, one person (`list`, `empty`, `person`, `personNone`, `adult`, `closed`, `soon18`, `now18`) | `GET /patient/persons` (A-11a) | | answers `MyPerson[]` to the app, with `limit` 10 besides the holder | | patient | A-11b-04 |
| Add, change (`add`, `addErr`, `limit`; gap 2) | `POST /patient/persons`, `PATCH /patient/persons/:id` (new) | `commandId`, `name`, `sex`, `birthDate`, `relation`, `expectVersion` | `MyPerson`; a changed birth year or sex closes a file it no longer agrees with | 409 `family_full`; 400 `validation_failed` | patient | A-11b-04 |
| Remove (`remove`; gap 9) | `DELETE /patient/persons/:id` (new) | `commandId` | `appointments` in the question; they stay in the clinic, the links end, the self-reported data goes | 409 `is_holder` | patient | A-11b-04 |
| Charts on my number (`charts`, `noCharts`) | `GET /patient/charts/found` (new) | | `items[]` (`FoundChart`): charts whose contact or second phone is the proven one (gap 24) | | patient | A-11b-04 |
| Match (`match`, `noMatch`, `receptionNeeded`, `matched`) | `POST /patient/charts/found/:id/link` (new) | `commandId`, `personId`, `birthYear` | `ChartLink`. The typed year, the person's stored year and the chart's must all agree (one year either way when the clinic estimated it), and the sex; a disagreement of any is one failed try. `file: open` only when the chart is a child's under 18, or the person is the holder and the name agrees too (ADR-0034's normalising); everything else is `needs_consent` | 409 `no_match` with `attemptsLeft`; 409 `reception_needed` with the clinic's phone, after three per chart and proven phone, whatever the account (gap 26) | patient | A-11b-04 |
| End a link (`unlink`) | `DELETE /patient/links/:id` (new) | `commandId` | the papers leave the device; the clinic keeps its chart | | patient | A-11b-04 |
| Ask for a consent (`askConsent`, `waitReception`) | none | | the two ways explained; the next appointment comes from the list | | | A-11b-05 |
| Type the code (`typeCode`, `codeOld`, `opened`; gap 3) | `POST /patient/persons/:id/consent` (new) | `commandId`, `code` | `MyPerson`; links this person to the charts the adult holds as `holder` at that moment and opens them, also when the phones differ (gap 25); no later chart; the same command answers the same result | 409 `code_invalid`, the same for wrong, ended, used and another person's; five tries in an hour | patient | A-11b-04 |
| Give a consent (`iAsk`, `iCode`; gap 3) | `POST /patient/consents/codes`, `DELETE /patient/consents/codes/current` (new) | `commandId` | `code` (6 digits), `expiresAt` (10 minutes, once); one at a time, stored as an HMAC | 409 `no_own_chart` | patient, adult | A-11b-04 |
| Who sees my file (`iList`, `iNone`, `iEnd`; gap 4) | `GET /patient/consents`, `POST /patient/consents/:id/end` (new) | `commandId` | `items[]` (`name`, `relation`, `since`, `clinics[]`, `way`); ends at the next request of the other account, which is told nothing | | patient | A-11b-04 |

### Search, doctor, booking (`A11bSearch`, `A11bDoctor`, `A11bBook`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Search (`typing`, `results`, `none`, `guest`) | `POST /public/doctors/search` (new) | `text`, `city`, `area`, `specialty`, `cursor` | `doctors[]` (`PublicDoctor` with `clinic`, `address`), `clinics[]` (`address`, `name`, `area`), `total`; ADR-0034's normalising, name match first, then nearest time; the public fields from A-11a's published copy, the order from a stored nearest time per doctor, refreshed by the clinic's own changes and at least every 5 minutes; a page keeps the order it began with | 429 by address | public | A-11b-04 |
| Filters (`fCity`, `fArea`, `fSpec`) | `GET /public/places` (new) | | `cities[]` with `areas[]` that have a listed doctor, `specialties[]`; kept for a day | | public | A-11b-04 |
| Favourites (`start`, `favs`, `faved`) | `GET /patient/favourites`, `PUT` and `DELETE /patient/favourites/:address/:doctorSlug` (new) | | `items[]` (`PublicDoctor`, or `gone` with the name kept) | | patient | A-11b-04 |
| Doctor, clinic (`page`, `branches`, `full`, `phoneOnly`, `gone`, `clinic`) | A-11a's page, doctor, types and free-time reads | | as there; a clinic's link or QR opens here when the app is installed | | public | A-11a-02 |
| Booking (`type`, `typeT`, `time`, `queue`, `soon`, `review`, `reviewQ`, `sending`, `done`, `doneQ`, `pending`, `failed`, `taken`, `expired`, `sameDay`, `limit`, `blocked`) | A-11a's holds, review and confirm | as there | as there; a time tapped on the doctor's page is held first and the types that do not fit it offer others | as there | public, then patient | A-11a-02 (reads), A-11a-04 |
| For whom (`who`) | `GET /patient/persons` | | a person without any chart can be chosen (gap 2) | | patient | A-11b-04 |
| Share health answers (`share`; criterion 27) | the confirm of A-11a | gains `shareHealth` (true, false or absent) | asked when this person has answers and this clinic was never asked; kept per person and clinic, so it needs no link; the answers follow the booking in the same transaction, and go with it when reception joins the booking to an existing chart | | patient | A-11b-04 |
| Sign in half-way (`signin`; gap 22) | A-11a's sign-in with `holdId` | | the step to go on from | | public | A-11a-04 |
| Permission (`perm`, `permSys`) | `PUT /patient/devices/current` (below) | | asked after the first booking | | patient | A-11b-04 |

### «مواعيدي» (`A11bAppointments`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Lists, one (`coming`, `past`, `empty`, `longNames`, `one`, `approval`, `refused`, `noAnswer`, `byClinic`, `pastOne`, `clinicMoved`, `late`, `unavailable`) | `GET /patient/appointments`, `GET /patient/appointments/:id` (A-11a) | gains `personId` | gains the added fields of `MyAppointment`; every appointment of a linked chart, whoever booked it; kept | | patient | A-11b-04 |
| Confirm (`confirmed`; criterion 19) | `POST /patient/appointments/:id/confirm` (new) | `commandId`, `expectVersion`, `pressedAt` (optional: when it was pressed, at most now; a request written by WhatsApp after it stays open) | `MyAppointment`; A-04's confirmation with `channel: app`; the version comes with the reminder, so a time the patient has not seen is never confirmed or cancelled | 409 `not_active`, `stale` → the new time is shown; `call_clinic` while the clinic is suspended → «اتصل بالعيادة قبل أن تذهب» | patient | A-11b-04 |
| Move, cancel (`move`, `moved`, `moveWait`, `moveNo`, `movesUsed`, `cancel`, `cancelled`) | A-11a's move and cancel | as there | as there | as there | patient | A-11a-04 |
| Withdraw a request (`approval`, `moveWait`) | `POST /patient/appointments/:id/cancel` (A-11a); `DELETE /patient/appointments/:id/move` (new) | `commandId` | `MyAppointment`; a new booking request ends, or only the asked time goes free | 409 `request_handled` → read again; `call_clinic` while the clinic is suspended → read again, «للتغيير اتصل بالعيادة» | patient | A-11a-04, A-11b-04 |
| Cancelled offline (`queued`, `tooLate`) | the cancel, sent on return | `commandId` | past the deadline the appointment stands and the app says so; «تراجع» before sending removes it from the phone | 409 `too_late` | patient | A-11a-04 (client A-11b-05) |

### The live turn and arriving (`A11bLive`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Live (`far`, `near`, `delay`, `before`, `called`, `recalled`, `inside`, `passed`, `done`, `stale`, `stopped`, `dayOff`; gap 11) | `GET /patient/appointments/:id/turn` (A-11a), `GET /patient/realtime-token` (new) | | gains the added fields of `Turn`; at most 2 s after the queue changed; also for a walk-in on a linked chart; kept with its time | 409 `not_today` | patient | A-11b-04 |
| Alerts (`nearPick`, `travel`; gap 5, improvement 2) | `PUT /patient/appointments/:id/alerts` (new) | `near` (2, 3, 5, 10 or null), `travelMinutes` (or null) | `Turn`; both remembered for the next time; no location is asked | 409 `not_active`, `not_today` | patient | A-11b-04 |
| Cancel the number (`cancelQ`, `cancelledQ`, `cancelLate`) | A-11a's cancel | as there | | 409 `too_late` once checked in (OD-291), `already_called` once called | patient | A-11a-04 |
| Arrive (`arrive`, `camera`, `typeArrive`, `arriveWho`, `arrived`; gap 12) | `POST /patient/check-in` (new) | `commandId`, `code`, `appointmentIds[]` (after `arriveWho`) | `arrived[]` (`appointmentId`, `at`), or `choose[]` when several persons have an appointment today in that branch | 409 `code_invalid` (another clinic or another day; `arriveFail`), `too_early` with `opensAt` (2 hours; `early`), `nothing_today` (`arriveNone`), `approval_waiting` (`arriveWait`), `check_in_off` (`arriveOff`), `reception_only` after reception took the arrival back (`arrivalUndone`; gap 28); ten tries in an hour | patient | A-11b-04 |

### Notifications (`A11bNotify`) and «الإشعارات» (`A11bInbox`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| This phone | `PUT /patient/devices/current` (new) | `pushToken`, `permission`, `channel` (importance of «مواعيد»), `battery` (`free`, `restricted`, `unknown`), `brand`, `sdk`, `appVersion`, `liveTurn`, `leaveNow` | the device with `lastReceiptAt`; sign-out, an ended device and `newHolder` remove the push token; receipts by `POST /patient/devices/receipts` (new) with message ids | | patient | A-11b-04 (sender A-09-04) |
| Reminder and its buttons (`remind`, `okd`, `undo`, `cancelled`; gap 10) | the confirm and cancel above | | «إلغاء» leaves the phone after 10 s, unless «تراجع»; past the deadline it says so | | patient | A-11b-04 (client A-11b-05) |
| Near, called, delay, leave now (`near`, `called`, `delay`, `leave`; criteria 17, 18) | push events `turn_near`, `turn_called`, `turn_back`, `leave_now` (new), and A-09's delay | | one `turn_near` per appointment and distance; `turn_called` on each call and recall, 5 minutes, with A-10's destination or the doctor's name; a silent message takes it away when the turn passes; `turn_back` once a stopped queue goes on (OD-297) | | | A-11b-04 |
| Ongoing turn (`ongoing`; improvement 1) | the same signals, silent | | one notification that changes in place; ends with the turn | | | A-11b-04 (drawn by A-11b-05) |
| Other news (`moved`, `paper`, `device`, `access`; improvement 6) | push events `paper_ready`, `new_device`, `opening_asked` and `deletion_asked` (asked for at a reception; `startsAt` says when, without a button: opening the app refuses it), `access_changed`, `chart_phone_changed` (new), A-09's `moved` | | person and clinic; never the kind, the specialty or who. `paper_ready` waits until the file is stored; `access_changed` goes only to the account of the person whose file it is, when a consent is recorded; `chart_phone_changed` to the holders of the chart's links | | | A-11b-04 |
| Inbox (`list`, `read`, `empty`, `off`) | `GET /patient/inbox`, `POST /patient/inbox/read` (new) | `cursor`; `ids[]` or `all` | `items[]` (`id`, `event`, `personId`, `clinicName`, `at`, `subject` (null, or `startsAt`, `number`, `ahead`, `expectedAt`, `change`), `also` (`whatsapp`), `target`, `readAt`), 12 months; kept | | patient | A-11b-04 (records A-09-04) |

### «ملفي الطبي» (`A11bFile`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List (`list`, `child`, `empty`, `closed`, `noLink`; gap 6, improvement 7) | `GET /patient/papers` (new) | `personId`, `cursor` | `items[]` (`Paper`), newest first over every clinic, filtered by kind on the phone; `closed[]` (persons whose file is closed), `unavailable[]`; kept | | patient; file | A-11b-04 |
| A document (`rx`, `cancelledDoc`, `fetch`, `broken`) | `GET /patient/papers/:id` (new), `GET /patient/papers/:id/file` (new, `no-store`) | | the head with `sha256` of the bytes sent; the stored PDF of A-08, checked on the phone before it is shown; a cancelled one is the marked copy the staff route already makes, cannot be shared, and replaces the clean copy on the phone; marks it opened; audited; kept once opened | 409 `copy_pending` → «ننزّل الورقة» and again after 2 s; 410 `withdrawn` → `withdrawn` and the copy is erased | patient; file | A-11b-04 |
| For the pharmacy (`pharmacy`; improvement 4) | the head | | `lines[]` of the prescription (name, strength, form, directions), number, date, doctor, phone; the screen stays lit | | patient; file | A-11b-04 |
| Summary (`summary`, `edited`; gap 19) | the head | | `found`, `todo`, `followUp`, `editedAt`, `changed[]` (`field`, `before`, `after`; made by the server from the two versions) | | patient; file | A-11b-04 |
| Attachment (`attach`) | the head and file | | the image or PDF without place or camera data | | patient; file | A-11b-04 |
| Share (`share`) | none | | the phone's share sheet after the warning | | | A-11b-06 |
| Lock (`lockScreen`; gap 7) | none | | asked again after 5 minutes away | | | A-11b-06 |

### «معلوماتي الصحية» and who opened (`A11bHealth`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Read, write (`mine`, `blank`, `allergy`, `chronic`, `meds`, `blood`, `saved`; gap 13) | `GET`, `PUT /patient/persons/:id/health` (new) | `commandId`, `allergies`, `chronic`, `medicines` (each `none`, `unknown`, null or `items[]`), `blood`, `expectVersion` | the answers, `sharedWith[]` (clinics); for an adult with an account of their own, their answers once the file is open, read only; otherwise the ones this account wrote; a change goes to the clinics that see them, as new items | 409 `stale`; kept and sent on return | patient; the holder, a family member without an account, or an adult whose file is open | A-11b-04 |
| Sharing (`sharing`, `stopShare`; gap 14) | `PUT /patient/persons/:id/health/sharing` (new) | `commandId`, `clinicId`, `on` | `sharedWith[]`; what the clinic has stays | | patient | A-11b-04 |
| Who opened (`opens`, `opensEmpty`; gap 15) | `GET /patient/persons/:id/openings` (new) | `cursor` | `items[]` (`day`, `role` (`doctor`, `assistant`, `reception`, `owner`, `accountant`, `support`; of several roles the one the reading needed), `clinicName`), 12 months, one line per role, clinic and day; from the audit of chart reads | | patient; file | A-11b-04 |

### «حسابي» and the app itself (`A11bSettings`, `A11bSystem`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Account (`root`) | `GET /patient/session` (A-11a) | | gains `family`, `fileViewers`, `sharedClinics`, `devices` (counts) | | patient | A-11b-04 |
| Notifications (`notif`, `tested`, `notifOff`, `battery`; improvement 5) | `PUT /patient/devices/current`; `POST /patient/devices/current/test` (new) | | `sentAt`; the phone shows the test and answers a receipt; the guide per brand is in the app | 409 `push_off` | patient | A-11b-04 |
| Devices (`devices`, `endDev`, `ended`, `kicked`; gap 8) | `GET /patient/devices`, `DELETE /patient/devices/:id` (new) | | `items[]` (`id`, `model`, `lastUsedAt`, `current`); the ended one gets 401 `session_ended` and erases its store; after 90 days without use 401 `session_expired` (`A11bSystem` `expired`) does the same | | patient | A-11b-04 |
| Lock, look (`lock`, `lockNone`, `look`) | none | | kept on the device | | | A-11b-05 |
| New number (`phone`, `phoneUsed`) | `POST /patient/phone-change`, `GET …/:id`, `POST …/:id/take` (new) | `phone`; `commandId` to take | `Proof`; the account moves to it once proven; links stay; the clinics are shown the difference; `take` closes the other account to this number as `newHolder` does | 409 `phone_in_use` only after the proof; 409 `phone_unproven` on a phone that a clinic alone confirmed | patient | A-11b-04 |
| Privacy, licences, about, sign out (`privacy`, `about`, `licences`, `signout`) | `DELETE /patient/session` (A-11a) | | the store is erased | | patient | A-11a-04 |
| Delete (`delete`, `deleteAppts`, `deleted`; gap 16) | `GET /patient/account/deletion`, `POST /patient/account/deletion/proof` with its read and claim, `POST /patient/account/deletion` (new) | `commandId`, `proofId`, `appointments` (`keep`, `cancel`) | a `Proof` with a purpose of its own, on `A11bStart`'s code and claim states; `upcoming`, `cancellable`; `deletesOn` (14 days); every session ends | 409 `proof_needed` | patient | A-11b-04 |
| Oldest version (`update`, `saved`, `maintenance`, `old`; gap 22) | `GET /public/app-config` (new) | `platform`, `version` (query) | `oldest`, `latest`, `maintenanceUntil`, `supportPhone`; every `/patient` route answers 426 `app_too_old` to an older app, which keeps its stored appointments readable | | public | A-11b-04 |

## Contract: account deletion on the web (`A11bDelete`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Prove the number (`start`, `code`, `wait`, `claim`, `expired`) | `POST /public/account-deletion`, `GET /public/account-deletion/:id`, `POST …/:id/claim` (new) | `phone` | `Proof` with a purpose of its own: it opens no session. Reception sees a claim like any other | 429; 503 `verification_down` | public, the same device | A-11b-04 |
| Is it yours (`birth`, `birthWrong`, `birthStop`, `noAccount`) | `POST …/:id/birth-year` (new) | `year` | `next` (`appointments`, `confirm`); `noAccount` is said only after the proof | 409 `year_wrong` with `attemptsLeft`; after three the identity claim of `A11bStart` | the same device | A-11b-04 |
| Confirm (`appts`, `noAppts`, `failed`, `done`) | `POST …/:id/confirm` (new) | `commandId`, `appointments` | `upcoming`, `deletesOn` | the same command answers the same result | the same device | A-11b-04 |

## Contract: the clinic

### «حساب المريض» in the chart (`A11bAccount`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Card (`self`, `none`, `child`, `adult`, `ownPhone`, `merged`, `eighteen`, `phoneDiff`, `phoneNew`; improvement 8) | `GET /patients/:id/app-links` (new) | | `items[]` (`AppLink`), `attempt` (null, or `id`, `at`, `phoneTail`, `samePhone`, `mismatch` `birth_year`/`sex`), `provenPhone` (null, or the holder's new number), `mergedFrom`, `turned18On`, `appQr` | without the key: `linked` true or false only; support: `count` only | `patients.app_links.manage` | A-11b-04 |
| Consent in person (`consent`, `consentOk`, `consented`) | `POST /patients/:id/app-links/:linkId/consent` (new) | `commandId`, `present: true`, `agreed: true`, `expectVersion` | the card; opens this clinic's file only | 409 `stale`, `is_minor` | `patients.app_links.manage` | A-11b-04 |
| Close the file (`stopAsk`, `stopped`; gap 4) | `POST …/:linkId/stop-file` (new) | `commandId`, `expectVersion` | the card; appointments stay | 409 `stale` | `patients.app_links.manage` | A-11b-04 |
| End the link (`endAsk`, `ended`) | `POST …/:linkId/end` (new) | `commandId`, `reason` (`patient_asked`, `phone_not_theirs`, `by_mistake`), `expectVersion` | the card; the other account sees the clinic gone, without a reason | 409 `stale` | `patients.app_links.manage` | A-11b-04 |
| After three tries (`tries`, `linkAsk`, `linkOk`, `linked`; criterion 66) | `POST /patients/:id/app-links` (new) | `commandId`, `attemptId`, `relation`, `idSeen: true` | the card, now with the holder's name; an adult's file still needs consent | 409 `attempt_gone` | `patients.app_links.manage` | A-11b-04 |
| Who the holder is (`A11bIdentity`: `form`, `match`, `noMatch`, `stop`, `expired`; gap 27) | `POST /patients/phone-claims/find` (A-09) answers `kind: identity`; `POST /patients/identity-claims/:id/confirm` (new) | `commandId`, `given`, `father`, `family`, `birthYear`, `idSeen: true` | `match` true or false; the member types what the paper says and never sees the account, its phone or what the patient asked for; audited in the member's clinic by ids | 409 `no_match` with `attemptsLeft`; 409 `claim_stopped` after three; 410 `code_expired` | `patients.phone.verify` | A-11b-04 |
| Correct the year or phone (`birthFix`, `phoneFix`, `phoneFixed`, `phoneDiff`) | `PATCH /patients/:id` (A-03) | | the attempt clears and the tries start again | A-03's | `patients.manage` | A-11b-04 (the clearing) |

### «ما يراه المريض» in the visit (`A11bRelease`) and at issue (`A11bIssue`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (every state) | `GET /clinical/visits/:id/release` (new) | | `summary` (null, or `found`, `todo`, `followUp`, `Release`), `documents[]` and `attachments[]` (head with `Release`), `older[]` (before `appSince`, the newest 50), `account` (`none`, `linked`), `addendumAfter` (`addendum`; gap 20) | | `clinical.notes.view`; support reads it as it reads the note (OD-245) and changes nothing; who reads the visit and not the whole chart («مرضاي فقط») sees the visit's own files and no `older` | A-11b-03 (`openedAt`, `account` A-11b-04) |
| Prepare (`before`, `edit`, `long`) | `POST /clinical/visits/:id/release/draft` (new) | | the text from the signed visit's diagnoses, plan and follow-up; nothing is stored; the phone preview uses the same shape | 409 `not_signed`, `patient_archived` | `clinical.release`, own visit | A-11b-03 |
| Send, edit (`noAccount`, `savedNow`, `sentNow`, `edited`; gaps 18, 19) | `PUT /clinical/visits/:id/release/summary` (new) | `commandId`, `found`, `todo`, `followUp` (≤ 1,000 characters together), `expectVersion` | `Release`; without an account it waits; an edit replaces the text, each version is kept; the same words again make no version and end the reminder | 400 `too_long`; 409 `stale`, `not_signed`, `patient_archived` | `clinical.release`, own visit | A-11b-03 |
| Withdraw (`withdrawAsk`, `withdrawn`) | `POST …/release/summary/withdraw` (new) | `commandId`, `expectVersion` | `Release` with `openedAt` | 409 `stale` | `clinical.release`, own visit | A-11b-03 |
| Show, hide a document (`docs`, `hideAsk`, `docsOld`; criterion 24) | `PUT /clinical/documents/:id/release` (new) | `commandId`, `shown`, `expectVersion` | `Release`; a cancelled one stays marked, and one cancelled as `wrong_patient` is withdrawn by itself in the same transaction (gap 23) | 409 `stale`; `already_cancelled`: showing one cancelled as `wrong_patient`; `patient_archived`: showing one of an archived chart (taking back is always possible, here and in the two rows beside) | `clinical.release`, own document | A-11b-03 |
| Show, hide an attachment (`att`, `attShown`, `hideAtt`) | `PUT /clinical/attachments/:id/release` (new) | as above | `Release`; hiding the file in the chart also takes it from the patient | 409 `stale`, `file_hidden`, `patient_archived` (showing only) | `clinical.release`, a treating doctor | A-11b-03 |
| The tick at issue (`on`, `off`, `kindOff`, `noAcc`, `sick`, `issued`, `issuedHid`, `issuedNoAcc`) | A-08's preview and issue routes | gains `showInApp` | the preview gains `appDefault` (from the owner's kinds) and `account`; the issued head gains `Release`, and so does `GET /clinical/documents/:id` (`release`), the only way to a paper written outside a visit | A-08's; 409 `document_issued`: a second issue with another tick | as A-08; the tick needs `clinical.release` | A-11b-03 |

### «تطبيق المريض» in the settings (`A11bAppSettings`), the screen's code (`A11bTv`), self-recorded arrivals (`A11bArrival`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Settings (`open`, `kindOff`, `checkin`, `noScreen`, `saved`, `stale`; gap 21) | `GET`, `PUT /settings/patient-app` (new) | `commandId`, `kinds` (four switches), `nearDefault` (2, 3, 5, 10), `selfCheckIn`, `expectVersion` | the same, `appSince` (the day A-11b-04 goes live, or the clinic's first day if later; not editable; null before that day is named, and nothing appears by itself), `branches[]` without a screen; a kind applies to papers issued from now on | 409 `stale` | `clinic.settings.manage`; support reads | A-11b-03 (`nearDefault`, `selfCheckIn` take effect with A-11b-04) |
| The code on the screen (`A11bTv`; criterion 67) | `GET /screen/state` (A-05) | | gains `checkIn` (null, or `code` of 4 characters, `qr`); a new one each day per branch; taken away with the figures when the screen loses the line | | the screen | A-11b-04 |
| «سجّل وصوله بنفسه» (`self`) | A-05's queue reads | | the entry gains `arrivedBy` (`staff`, `patient`) | | `queue.view` | A-11b-04 |
| Take it back (`undoAsk`, `undone`; criterion 68) | `POST /appointments/:id/undo-arrival` (new, beside A-05's `arrive`) | `commandId`, `expectVersion` | the entry, not arrived, with its number; the live view says that reception did not find them | 409 `already_called`, `not_self_recorded`, `stale`; only reception can record the arrival again that day | `queue.manage` | A-11b-04 |

## As built by A-11b-04
Where a row above says less, this holds:
- **`DELETE` routes take no body.** Ending twice answers the same, so persons, links, moves, devices and consent codes need no `commandId`.
- **Conditions on time:** an appointment's confirm, cancel and move send `expectedUpdatedAt`, as A-11a's do; persons, health answers and the clinic's link actions send `expectVersion`.
- **`GET /patient/session`** also answers `deletesOn`. While an account is being deleted only this read, signing out and restoring answer; everything else is 409 `being_deleted`.
- **Two phrases more** beside A-09's: proving a new number and deleting an account each send WhatsApp words that say what they do (as OD-280).
- **Recovery** answers its own `id` with the read that opens the older account; the app gets a new `token` there once. When the older account still has its number, its phones get `opening_asked` and the read answers `waiting` with `opensAt`, 24 hours on: the app keeps the recovery's `id` and says the day. It then has 24 hours to open it (`expired` after). Any use of the older account in that day answers `stopped` (OD-296, ADR-0069); a request with `x-shifa-own-work: 1`, which nobody pressed, is no use.
- **Deleting an account** on the web keeps one proof through all its steps: `next` (`birth_year`, `reception`, `appointments`, `confirm`, `waiting` with `opensAt`, `stopped`, `no_account`, `done`), `plan` (what is ahead and what can be cancelled, `inOneClinic` after a clinic's word) and, once asked, `deletion` with its day.
- **`GET /patients/:id/app-links`** puts the whole card under `card`, null for who may not manage it; `linked` or `count` stands beside it.
- **«لا يوجد» of the patient** stands beside the clinic's history as said by the patient. It is no check (criterion 27).
- **Search** answers at most 500 doctors for one question, and names clinics on the first page only, when words were typed.
- **The check-in code** is 4 characters of `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`; its QR reads `SHIFA-<code>`.
- **The owner of the clinic** gets `allowed: hide` on what a doctor who left, or lost `clinical.release`, had released (OD-293).
- **A closed file stays closed** (`file: closed`) when the chart is linked again, booked again or found by the number's next account; a new consent, at reception or by a code, opens it. When somebody ends their own link, or says they are somebody else, the files they had opened to others close (OD-295).
- **A code for a chart that is linked to another of the account's people** answers `code_invalid` and is not used up.
- **Taking back an arrival** answers 409 `already_called` also when the patient was called and then put back among
  those who wait.

## Existing API met by these screens
| Found | Why it matters | Decision |
|---|---|---|
| A-11a's session is a 30-day httpOnly cookie | The app has no browser | the same session table with a kind; the app gets a token for the keystore, 90 days without use; a cookie is refused as a token and the reverse; A-11b-04 |
| The history already has `source: self_reported` and a doctor's confirmation (A-07-05) | Criterion 27 | reused with three changes: the actor columns take a kind so that a patient needs no member; blood group gets a place; «لا أعرف» is sent as not recorded with that word. Nothing a clinic recorded or confirmed changes; an item the patient takes away ends only while no doctor confirmed it; A-11b-04 |
| `alerts.ts` and `rx-safety.ts` read any `no_known_allergy` as checked | A patient's «لا يوجد» would pass for the doctor's | a self-reported one stays «غير مسجّلة» with «ذكر المريض: لا يوجد» until a doctor confirms it; tested in A-08's allergy check; A-11b-04 |
| `CANCEL_REASONS` of documents include `wrong_patient` | Papers now appear by themselves | gap 23; A-11b-03 |
| `CONFIRM_CHANNELS` is `phone`, `whatsapp`, `in_person` | Confirming in the app | gains `app`; A-11b-04 |
| `APPOINTMENT_EVENT_KINDS` has no taking back of an arrival | Criterion 68 | gains `arrival_undone`, for arrivals the patient recorded, before the call; `queue_command` needs a member and has one target, so its actor takes a kind and a family arriving writes one row each; A-11b-04 |
| Documents are stored as PDF with a hash and never change (A-08) | Criterion 25 | the patient reads the stored file, or the marked copy `printing.service.ts` makes for a cancelled one; the PDF is made after issue (`copy_pending`), so the message waits for it; A-11b-04 |
| Issued documents have no word on who sees them | Criteria 21 to 24 | a release table beside documents, visits and attachments, one row per subject with its versions; the document row is not touched; rows before `appSince` start hidden; A-11b-03 |
| `GET /patients/:id/reads` names members, and logs openings by the owner and accountant too | Criterion 26 shows roles only | the same audit rows through an answer of their own, never the staff route; A-11b-04 |
| `GET /screen/state` is read by a paired device | The daily code must not leave through it to a stranger | it is on the wall for everyone; it proves presence only together with an appointment today and a session; A-11b-04 |
| A-11a counts birth-year tries by account and proof, and the session's end knows no device | Gap 26; push tokens | tries on a chart are counted by chart and proven phone in a row that outlives the account; `DELETE /patient/session` also ends the device; A-11b-04 |
| Merging charts (A-03) knows no links | The narrower access stays | the merge moves the links and keeps the narrower until confirmed; A-11b-04 |
| Support sessions hold `clinical.notes.view` read-only (OD-245) | They would see whose account it is | link reads answer them a count only; tested; A-11b-04 |
| A-12's export must classify every new table (ADR-0062) | New tables | releases, consents and links leave with the clinic; accounts, family and devices never; both slices |
