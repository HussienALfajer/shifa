# A-11a screen-to-API contract

Status: Final for A-11a-02 to A-11a-05. Drawn in [A-11a-01](../../slices/A-11a-01-design-and-screen-contract.md) and approved by the owner 2026-12-24 · Date: 2026-12-24 · Owner: product owner
Companion of [spec A-11a](A-11a-doctor-verification-and-online-booking.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-08's contract](../clinical/A-08-screen-contract.md) hold unchanged: one row per screen and state, keys not Arabic text, server time, `commandId`, stale writes with `expectVersion`, `allowed[]`, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 429, 5xx), which are not repeated here. What A-11a adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-11a-01 slice file: gaps 1 to 25 are criteria 30 to 54, improvement n is criterion 54 + n, gaps 26 and 27 are criteria 64 and 65. "Criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row, A-11a-02 or A-11a-04. A UI slice is named only for client behaviour.
- **Three principals** (ADR-0063). `public`: anonymous, reads the published copy and free times only. `patient`: the session a proven phone opens, in its own httpOnly cookie, never accepted by a staff route, and a staff session is never accepted by a patient route. `member` and `super admin` as today.
- **Public answers never say** who booked, why a time is missing, that a chart exists or is similar, how many no-shows a person has, or why a doctor is not listed. `halted` and `stopped` say that online booking or the page is stopped (spec, "Edge cases"), never by whom or why.
- **Privacy.** Names, phones, birth dates, codes, licence numbers and papers are never in a URL, signal, log, span, error or audit row; searches and codes go in a POST body. Public pages send `Referrer-Policy: no-referrer`. The `wa.me`, `tel:` and maps links are built by the browser.
- **Sent is not promised.** A patient hears of a decision in «مواعيدي» always, and by message only through A-09's ladder. No answer or text says that someone was told before a message left.
- **Support** sees states: names in requests, phones and papers are null; papers answer 403 `support_read_only`.
- **Realtime.** Signal `booking.requests` on the branch's queue channel (kind and ids only); A-04's and A-05's signals carry online bookings as any other. Patient pages poll: the proof every 3 s, the day's view as A-05's ticket page.
- **Entitlement off** (`public.booking`): the page answers `state: stopped`, the acts of the member routes answer 403 `feature_unavailable` (the code every entitlement uses), and existing bookings stay.
- **Online only:** everything here. A lost connection keeps what was typed on the device and retries with the same id.
- **Permission keys** (new): `public.page.manage`, `booking.online.manage`, `booking.requests.decide`, in `permissions[]` and as rows of the team screen's existing list; no new drawing.

### Shared shapes
- **`PublicDoctor`**: `slug`, `name`, `title` (`د.` for every verified doctor), `specialty` (`general`, `dental`, `orthopedics`), `verified` (always true when listed), `photoUrl` or null, `text` or null, `branches[]` (`slug`, `next`), `online` (`on`, `off`, `halted`), `fee` (`Fee`).
- **`NextFree`** (`next`): `kind` `slot` (`startsAt`), `queue` (`date`, `shiftId`, `now`, `nextNumber`, `expectedAt`, `openUntil`), `full` (`opensAt`), or `none` (`searchedUntil`).
- **`Fee`**: `kind` `service` (`name`, `amount` in minor units, `currency`) or `at_clinic`. Never converted.
- **`PublicBranch`**: `slug`, `name`, `address`, `landmark` (improvement 1), `phone`, `pin` (null, or `lat`, `lng`), `hours[]` (per weekday), `openNow` (null, or `until`), `timeZone`, `city`.
- **`Hold`**: `id`, `until`, `extendable` (gap 4: up to 15 minutes in all), `kind` (`slot`, `queue`), `startsAt` or `number` with `expectedAt`. Bound to the device by an httpOnly cookie; the row holds no personal data.
- **`Person`** (`relation` is the holder's word for the person; the chart's own link keeps A-03's `PATIENT_RELATIONS`, mapped with the sex): `id`, `name` (given, father's, family), `sex`, `birthDate` or `ageYears`, `relation` (`self`, `child`, `parent`, `spouse`, `sibling`, `other`).
- **`MyAppointment`**: `id`, `person` (`name`, `relation`), `clinic`, `branch`, `doctor` (public fields), `type`, `startsAt` or `queue`, `fee` (as shown at booking; gap 7), `state` (`confirmed`, `waiting_approval`, `declined`, `unanswered`, `cancelled`, `moved_by_clinic`, `past`), `move` (null, or `state` `waiting`/`declined`, `startsAt`, `decideBy`, `reason`), `decideBy`, `reason`, `changeUntil`, `movesLeft`, `bring` (improvement 2), `allowed[]` (`move`, `cancel`, `rebook`, `call`).
- **`VerificationState`**: `state` (`not_sent`, `in_review`, `returned`, `verified`, `stopped`), `submittedAt`, `verifiedAt`, `approved` (name, specialty, licence, end date), `pending` (null, or what waits: `state` `in_review`/`returned`, `sentAt`, `details`; also before the first approval), `papers[]` (`kind` `identity`/`degree`/`licence`, `state` `missing`/`ready` (uploaded, not sent)/`in_review`/`accepted`/`returned`, `note`, `uploadedAt`), `reason` (stopped only), `licenceEndsIn` (days, from 30), `version`, `allowed[]`.
- **`Listing`** (why a doctor is or is not public; criterion 8, gap 17): `listed`, `since`, `checks[]` (`verified`, `agreed`, `has_week`, `clinic_published`, `entitled`; each `ok` with `detail`).
- **`Proof`**: as in [A-09's contract](../messaging/A-09-screen-contract.md), purpose `patient_sign_in`.

## Drawings
"Shifa Screens · Clinic web", page "Proposals", under «A-11a»: public `A11Clinic`, `A11Doctor`, `A11Book`, `A11My`, `A11Privacy` (each with `…Phone`); clinic `A11PublicPage`, `A11Online`, `A11Requests`, `A11Marks`, `A11Verify`, `A11Profile` (each with `…Tablet`, `…Phone`), `A11Pin` with its phone, `A11Poster`; `A11SheetComponents`. "Shifa Screens · Admin web": `A11VerifyQueue`, `A11VerifyOne` and their phones.

## Contract: the public site (Next.js, no session)

### Clinic page (`A11Clinic`) and doctor page (`A11Doctor`)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Clinic page (`list`, `slow`) | `GET /public/clinics/:address` (new) | | `name`, `branches[]` (`PublicBranch`), `doctors[]` (`PublicDoctor`, nearest free time first, then name; gap 1), `state` (`published`, `stopped`), `updatedAt`; rendered on the server and read without scripts; one doctor → the doctor's page | an old address answers 301 to the new one for 12 months (gap 15) | public | A-11a-02 |
| Nearest times by themselves (`slow`) | `GET /public/clinics/:address/next` (new) | | `doctors[]` (`slug`, `branchSlug`, `next`); the page shows first and the times after | a failure hides the times, not the doctor | public | A-11a-02 |
| Online booking off (`off`) | the page read | | `online: off` for every doctor → «الحجز هنا بالهاتف» | | public | A-11a-02 |
| Stopped (`stopped`; gap 14) | the page read | | `state: stopped`, `name`, `phone` and nothing else; answered with status 200 and `noindex`; also for a suspended clinic | | public | A-11a-02 |
| Wrong address (`notFound`) | the page read | | | 404, the same for never published and unknown | public | A-11a-02 |
| Doctor page (`slots`, `queue`, `none`, `full`) | `GET /public/clinics/:address/doctors/:slug` (new) | | `doctor`, `branch`, `next`, `days[]` (the nearest days with times), `others[]` | 404 when not listed | public | A-11a-02 |
| Two branches (`two`; gap 2) | the read above | `branch` (query) | without `branch` for a doctor in two: `branches[]` only, each with its nearest time; the times come once one is chosen | | public | A-11a-02 |
| Stopped by the platform (`halted`) | the read above | | `online: halted` → «الحجز عبر الإنترنت متوقف»; no reason, no «موثّق» | the page leaves the listing within 60 s; this answer serves links kept | public | A-11a-02 |
| Map (`map`) | `GET /public/map/tiles/:z/:x/:y` (new) from our own server ([the file](../../process/map-tiles.md)) | | loaded on a press only; «الاتجاهات» opens the phone's map app with `pin` | no tiles → the address stands | public | A-11a-02 |
| Visits (improvement 7) | `POST /public/clinics/:address/visits` (new) | | a daily count per clinic: no cookie, no address stored, bots left out | never shown | public | A-11a-02 |
| Privacy text (`A11Privacy`: `text`, `fresh`) | `GET /public/privacy` (new) | | `version`, `date`, `sections[]`, `changes[]` since the version before (gap 23) | | public | A-11a-02 |

### Free times under the online rules (criterion 15)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Types (`A11Book` `type`) | `GET /public/clinics/:address/doctors/:slug/types` (new) | `branch` | `items[]` (`id`, `name`, `minutes`, `hint` `first`/`follow_up` or null, `fee`, `bring`); the types offered online only | | public | A-11a-02 |
| Days and times (`time`, `noTimes`) | `GET /public/clinics/:address/doctors/:slug/free-time` (new) | `branch`, `typeId`, `from`, `days` (≤ 14) | `timeZone`, `days[]` (`date`, `times[]`, `queues[]`, `closed`), `nearest`, `searchedUntil`, `needsApproval` (A-11a-05: a move says before it is sent that the clinic answers first); A-04's function under the rules of 14 | 409 `online_off` → «الحجز بالهاتف» | public | A-11a-02 |
| A number (`number`) | the same read | | `days[].queues[]`, one per shift occurrence as A-04 names it (`date`, `shiftId`): `now`, `nextNumber`, `expectedAt`, `openUntil`, or `full` with `opensAt`; a day may hold times in one shift and numbers in another | | public | A-11a-02 |

## Contract: booking (`A11Book`)

| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Choose a time or number | `POST /public/holds` (new) | `address`, `doctorSlug`, `branch`, `typeId`, `startsAt` or `queue` (`date`, `shiftId`) | `Hold`; a held number is an estimate, because nothing is written to the clinic before the proof: the confirm answer carries the number given and the result shows it | 409 `slot_taken` with `nearest[]` → `taken`; 409 `queue_full`; 409 `online_off`; one hold per device: a new one frees the last; 429 by address; 409 `busy` when the holds without a proven phone reach the cap for this doctor and day (a script without cookies cannot empty a calendar) | public, device cookie | A-11a-04 |
| «أحتاج وقتًا أكثر» (`soon`; gap 4) | `POST /public/holds/:id/extend` (new) | | `Hold` with 5 more minutes, 15 in all | 409 `hold_ended` → `ended` | the same device | A-11a-04 |
| Hold still mine? (`taken`, `ended`) | `GET /public/holds/:id` (new) | | `Hold`, `state` (`held`, `taken_by_clinic`, `ended`), `nearest[]` | what was typed stays | the same device | A-11a-04 |
| Leave | `DELETE /public/holds/:id` (new) | | | | the same device | A-11a-04 |
| For whom (`who`, `whoErr`, `newMember`) | none before the proof | | kept in the page and on the device until the end; relation and the booker's own name for someone else (gap 5); no reason for the visit is asked | the shared `Person` rules say it while typing | | A-11a-05 |
| Saved family (`family`) | `GET /patient/persons` (new) | | `items[]` (`Person`) | | patient | A-11a-04 |
| Phone and consent (`phone`, `phoneErr`) | `POST /patient/sign-in` (new) | `phone`, `holdId`, `privacyVersion` | 201 `Proof` for every well-formed number, in comparable time; the hold then lasts until the code ends or 15 minutes in all, whichever is first; if the hold ends first the proof goes on and the times are offered again | 409 `privacy_changed`; 429 with `until` (`many`), by device and address, never by the number; 503 `verification_down` → the clinic's phone | public, device cookie | A-11a-04 (service from A-09-02) |
| Inside Facebook (`inApp`; gap 6) | none | | the browser is known by its name; «افتح في المتصفح», the choice kept in the link without personal data | | | A-11a-05 |
| Code (`code`, `late`, `hidden`, `other`, `expired`) | `GET /patient/sign-in/:id` (new) | | `Proof.state`; `verified` with `next` (`open`, `birth_year`); the first read after the proof opens the session (30 days) and uses the proof up; a second read by a device that is signed out answers `expired` | another device → 404 | the same device | A-11a-04 |
| Account on a new device (`birth`, `birthNo`; gap 27, also in `A11My`) | `POST /patient/sign-in/:id/birth-year` (new) | `year`, or `newHolder: true` | until it is answered no session opens and no answer holds a name; a match opens the account; `newHolder` starts an empty one, and the old account loses the number and its links until its owner is identified at a clinic (A-11b criterion 3); audited | 409 `year_wrong` with `attemptsLeft`; after three, only `newHolder` or reception; the count belongs to the account and the proof, so starting again does not reset it | the same device | A-11a-04 |
| Closed and opened again (gap 3) | the same read | | `hold` and the step to go on from; names come from the device | after the code ended → `expired` | the same device | A-11a-04 |
| Known phone (`known`), new text (`reconsent`; gap 23) | `GET /patient/session` (new); `PUT /patient/consent` (new) | `privacyVersion` | `phoneMasked`, `persons`, `consentVersion`, `currentVersion` | 409 `privacy_changed` | patient | A-11a-04 |
| Review (`review`, `reviewQueue`, `reviewFollow`, `reviewAsk`) | `POST /patient/bookings/review` (new) | `holdId`, `person` | `clinic`, `branch`, `doctor`, `type`, time or number, `fee` (gaps 7, 25), `changeUntil` or «حتى يُنادى» (gap 24), `needsApproval` with `decideBy` (criterion 22 as completed by gap 26), `arriveBefore`, `bring` | the limits are checked here too | patient | A-11a-04 |
| Confirm (`saving`, `fail`) | `POST /patient/bookings` (new) | `id` (client), `holdId`, `person` or `personId`, `booker` (gap 5), `privacyVersion` | `MyAppointment`; the same `id` answers the same booking, so a lost answer is asked again | 409 `slot_taken` and `queue_full` (both with `nearest`, on the review too), `hold_ended`, `online_off`, `privacy_changed`, `appointment_id_taken`; 400 for someone else without `booker`; price, staff rights and notes in the body are refused | patient | A-11a-04 |
| Limits (`limit`, `limit3`, `limit10`) | review and confirm | | | 409 `limit_reached` with `bookingLimit`: `kind` (`same_day`, `clinic`, `account`) and `own`, the booking in the way; `own` is null when the clinic made it, so nothing the clinic did is told | patient | A-11a-04 |
| Asked to call (`callUs`) | review and confirm | | | 409 `call_clinic` with `clinicPhone`; no reason said (criterion 26) | patient | A-11a-04 |
| Done (`done`, `doneQueue`, `pending`, `pendingQueue`) | the confirm answer | | plus `optIn` (null, or the clinic's link of A-09), `ics` built by the browser, `appLink`; share (improvement 3) by the phone's own menu | | patient | A-11a-04 |

## Contract: «مواعيدي» (`A11My`)

| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List (`list`, `empty`) | `GET /patient/appointments` (new) | `address`, `cursor` | `upcoming[]`, `past[]` (`MyAppointment`), read clinic by clinic (ADR-0063); on the clinic's site this clinic's only, the app asks without `address` | a clinic that fails is named, the others show | patient | A-11a-04 |
| Not proven yet (`signedOut`) | `POST /patient/sign-in` (above) without a hold | | then the list | | public | A-11a-04 |
| One (`one`, `late`, `pending`, `declined`, `noAnswer`, `byClinic`, `cancelled`) | `GET /patient/appointments/:id` (new) | | `MyAppointment`; `nearest[]` after a decline or no answer (improvement 5); after the deadline `allowed` holds `call` only | 404 for another account's | patient | A-11a-04 |
| Move (`move`, `moveAsk`, `moved`) | the free-time read; `POST /patient/appointments/:id/move` (new) | `id` (client), `startsAt`, `expectedUpdatedAt` | `MyAppointment`; at once, or as a request while the old time stays (gap 8); in approval mode times that overlap the old one are not offered; times only: a queue number is cancelled and taken again | 409 `slot_taken`, `overlaps_own`, `too_late`, `moves_used` (3; gap 9), `move_waiting`, `online_off`, `call_clinic`, `not_movable` (a number), `limit_reached` (`same_day`), `appointment_id_taken`, `stale` | patient | A-11a-04 |
| Move answered (`moveWait`, `moveNo`) | the read | | `move`; the old time holds until the clinic accepts, and stays if it declines or does not answer. `decideBy` is never later than 2 hours before the old time. A cancel, move, arrival or no-show of the old appointment closes the request and frees the asked time | | patient | A-11a-04 |
| Cancel (`cancelAsk`, `dayCancel`; gap 24) | `POST /patient/appointments/:id/cancel` (new) | `commandId`, `expectedUpdatedAt` | `MyAppointment`; a queue number until its check-in (OD-291), a request while it waits | 409 `too_late` (also once checked in), `already_called`, `stale`, `call_clinic` while the clinic is suspended | patient | A-11a-04 |
| The day (`day`) | `GET /patient/appointments/:id/turn` (new) | | `state` (`before_arrival`, `waiting`, `called`, `in_room`, `done`), `now`, `yours`, `ahead`, `expectedAt`, `delayMinutes`; before arrival `ahead` counts those before the number and says it is an estimate; a time without a number gives `startsAt` and the delay | not today → 409 `not_today` | patient | A-11a-04 |
| Book again (improvement 4) | the doctor's page | | the doctor, type and person of the past one, chosen again if still offered | not offered → the doctor's page | patient | A-11a-05 |
| Sign out (`outAsk`) | `DELETE /patient/session` (new) | | the device forgets the account, typed names, the list and any proof still open | | patient | A-11a-04 |

## Contract: the clinic

### «الصفحة العامة» (`A11PublicPage`) and the poster (`A11Poster`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`missing`, `ready`, `live`, `off`, `moved`) | `GET /public-page` (new) | | `state` (`never`, `published`, `stopped`), `address`, `movedFrom` (null, or `address`, `at`, `redirectsUntil`), `checks[]` (`doctor_ready`, `branch_address`, `public_phone`, `schedule`; gap 13), `doctors[]` (`memberId`, `name`, `specialty`, `branches`, `listing` (`Listing`), `fee` choice, `hidden` (`photo`, `text`)), `services[]` for the fee choice, `version` | | `public.page.manage`; support reads | A-11a-02 |
| Address while typing (`taken`, `bad`) | `POST /public-page/address/check` (new) | `address` | `free`, `reason` (`taken`, `reserved`, `shape`) | 429 | `public.page.manage` | A-11a-02 |
| Publish (`publishAsk`, `done`) | `POST /public-page/publish` (new) | `commandId`, `address` (first time only), `expectVersion` | the read; public within 60 s | 409 `not_ready` with the checks; 409 `address_taken`; 409 `address_fixed`; 409 `stale` | `public.page.manage` | A-11a-02 |
| Stop, publish again (`stopAsk`; gap 14) | `POST /public-page/stop` (new); publish | `commandId`, `expectVersion` | the read; `onlineBookings` (count) in the question | 409 `stale` | `public.page.manage` | A-11a-02 (count A-11a-04) |
| Shown price (criterion 10) | `PUT /public-page/doctors/:memberId/fee` (new) | `commandId`, `serviceId` or null (at the clinic), `expectVersion` | the read; follows the price list; a deactivated service falls back to «السعر في العيادة» and says so here | 409 `stale` | `public.page.manage` | A-11a-02 |
| Hide a photo or text (`hideAsk`) | `PUT /public-page/doctors/:memberId/hidden` (new) | `commandId`, `photo`, `text`, `expectVersion` | the read; the doctor sees it on their own screen | 409 `stale` | `public.page.manage` | A-11a-02 |
| Why a doctor is not shown (`why`; gap 17) | the open read | | `listing.checks` | | `public.page.manage` | A-11a-02 |
| Preview | the open read | | drawn with the same components as the public page | | | A-11a-03 |
| Visits (improvement 7) | `GET /public-page/figures` (new) | | `since`, `visits`, `booked`, `cancelledByPatient` | | `public.page.manage` | A-11a-02 (`booked`, `cancelledByPatient` A-11a-04) |
| Poster (`a4`, `a5`, `doc`) | `GET /public-page/poster` (new) | | `GET /public-page/poster`: `address`, `name`, `phone`, `doctors[]`; printed by the browser from `@shifa/print-templates` with the QR, the clinic or one doctor | 409 `not_published` → «انشر الصفحة أولًا» | `public.page.manage` | A-11a-02 (template A-11a-03) |

### «الحجز عبر الإنترنت» (`A11Online`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`off`, `on`, `approval`, `queue`, `notListed`, `doctor`) | `GET /booking/online-rules` (new) | `branchId` | `items[]` (`scheduleId`, doctor, branch, `modes[]` (`slots`, `queue`, from its shifts), `on`, `typeIds[]`, `daysAhead`, `noticeHours`, `maxPerShift`, `deadlineHours`, `approval`, `listing`, `types[]` (`id`, `name`, `minutes`, `bring`), `version`); a doctor gets their own only | | `booking.online.manage`; support reads | A-11a-02 |
| Save (`dirty`, `saved`, `invalid`) | `PUT /booking/online-rules/:scheduleId` (new) | `commandId`, the fields, `expectVersion` | the item; new bookings only; the summary sentence is built in the page; with `approval` times are offered from 3 hours ahead whatever `noticeHours` says (gap 26) | 400 `validation_failed` (ranges of 14, no type); 409 `stale` | `booking.online.manage` | A-11a-02 |
| What to bring (improvement 2) | `PUT /booking/types/:typeId/bring` (new) | `commandId`, `bring` (≤ 200, no links) or null, `expectVersion` | the type; one text for every doctor who offers it | 409 `stale`; 400 `validation_failed` | `booking.online.manage`; a doctor reads it | A-11a-02 |
| Stop (`offAsk`; gap 16) | `GET …/:scheduleId/online-count` (new), then the save | | `booked`, `requests` in the question; nothing is cancelled | | `booking.online.manage` | A-11a-02 (counts A-11a-04) |

### «طلبات الحجز» (`A11Requests`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List (`list`, `empty`) | `GET /booking/requests` (new) | `branchId`, `cursor` | `items[]` (`appointmentId`, `kind` `new`/`move`, `from` for a move, person (`name`, `sex`, `age`), doctor, type, time or number, `source`, `at`, `decideBy`, `noShows` (of the chart, null in a new one), `similar` (null, or `patientId`, `fileNumber`, `noShows`), `updatedAt`), soonest end first | signal `booking.requests` → read again | `booking.requests.decide` | A-11a-04 |
| Menu item and count (gap 12) | `GET /booking/requests/count` (new) | `branchId` | `count`, `show` (approval in use, or a request waits) | | `booking.requests.decide` | A-11a-04 |
| Accept (`accepted`) | `POST /booking/requests/:appointmentId/accept` (new) | `commandId`, `expectedUpdatedAt` | the appointment, which stands from now (`status` `booked`, `approval` null: the patient still confirms it when reminded); for a move the old time goes free in the same transaction | 409 `original_closed` when the old appointment is no longer active; 409 `request_handled` with who and when → `clash`; 409 `request_expired` → `gone` | `booking.requests.decide` | A-11a-04 |
| Decline (`decline`, `declined`; gap 10) | `POST /booking/requests/:appointmentId/decline` (new) | `commandId`, `reason` (`doctor_unavailable`, `other_doctor`, `call_us`, `day_full`), `expectedUpdatedAt` | the time is free again; the patient reads the reason in «مواعيدي» | as above | `booking.requests.decide` | A-11a-04 |
| Compare (`similar`; gap 11) | `GET /booking/online-patients/:patientId/similar` (new) | | `online`, `existing` (name, age, sex, phone, last visit, no-shows); A-03's duplicate read, audited as a chart opened | 404 once joined | `booking.requests.decide` | A-11a-04 |
| Join, or two people (`joined`) | `POST /booking/online-patients/:patientId/join`, `POST …/keep` (new) | `commandId`, `intoPatientId`, `expectVersion` | the appointment on the existing chart, the empty new chart archived. **The account sees this appointment only.** It is linked to the chart (appointments, never the file) only when the chart's contact phone is the proven one and the birth year agrees (A-11b criterion 8); reception cannot link by joining | 409 `has_visit` after the first visit → A-03's merge; 409 `limit_reached` `same_day` | `booking.requests.decide` | A-11a-04 |

### Marks on approved screens (`A11Marks`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Calendar, queue (`day`, `queue`) | A-04's calendar reads, A-05's `GET /queue/today` | | the appointment's `source` gains `web`, `app`; `approval` (null, `waiting` with `decideBy`); a card also says `similar` (A-11a-05: its new chart is like one of the clinic's, for a reader who decides requests; no name, no number) | | as today | A-11a-04 |
| «يُحجز الآن من الإنترنت» (improvement 6) | the calendar day and `GET /scheduling/free-time` | | `holds[]` (`doctorId`, `startsAt`, `until`), no person; reception books over it | | `appointments.view` | A-11a-04 |
| Appointment (`appt`, `join`, `joined`) | `GET /appointments/:id` (A-04) | | gains `online` (null, or `bookedFor` `self`/`family`, `bookerName`, `phoneVerified`, `shownFee`), `similar`; history: `rescheduled` and `cancelled` with `actorKind: patient` and `source` `web`/`app` | | as today | A-11a-04 |
| Chart (`chart`, `chartOld`) | `GET /patients/:id` (A-03) | | gains `origin` (`online` or null), `onlineBlocked` (null, or `at`, `byName`), `noShowCount`; `similar` (A-11a-05: left out, or the like chart's `patientId`, `fileNumber`, `noShows`) | | as today | A-11a-04 |
| Stop online booking for a chart (`blockAsk`, `blocked`) | `PUT /patients/:id/online-booking` (new) | `commandId`, `blocked`, `expectedUpdatedAt` | the chart; audited; appointments stay | 409 `stale` | `booking.requests.decide` | A-11a-04 |
| Bell (`bell`) | `GET /me/notices` (A-09) | | kinds `online_booking` (grouped), `booking_request`, `online_move`, `online_cancel` | | `booking.requests.decide` for requests, `appointments.view` for the others | A-11a-04 |

### Branch place (`A11Pin`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Read, save (`none`, `set`, `saved`, `checked`, `returned`, `noMap`) | `GET /branches`, `PATCH /branches/:id` (A-01) | gains `pin`, `landmark`, `publicPhone` | gains the same and `placeCheck` (null, `waiting`, `checked`, `returned` with `note`; gap 21); a changed address, landmark or pin shows at once and joins the queue | A-01's | as the branch form | A-11a-02 |

## Contract: the doctor

### «توثيق حسابي» (`A11Verify`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (every state) | `GET /me/verification` (new) | | `VerificationState`; `stopped` with the reason and the platform's contact (gap 22) | 403 without the doctor role → `noPerm` | own, doctor role; a support session has no person of its own here and reads who is listed in `GET /public-page` | A-11a-02 |
| Upload a paper (`upload`, `badFile`) | `POST /me/verification/papers` (new), chunks and commit as A-07's files | `kind`, `size`, `type` | `papers[]`; encrypted with the platform key, never a clinic's file; replaced until sent | 400 `file_too_large` (10 MB), `unsupported_type` (image or PDF by its content) | own | A-11a-02 |
| Send (`form`, `missing`, `review`) | `POST /me/verification/submit` (new) | `commandId`, `name`, `specialty`, `licenceNumber`, `licenceEndsOn`, `expectVersion` | `VerificationState` `in_review` | 400 `validation_failed` with what is missing; 409 `stopped`; 409 `stale` | own | A-11a-02 |
| One paper again (`returned`), new licence (`soon`, `renew`), a change (`edit`, `change`) | the same send | only what changed | `pending`; the page keeps the approved values until the decision | as above | own | A-11a-02 |
| What was decided | `GET /me/verification`; the bell of A-09 | | the state on the page; notice kinds `verification_decided`, `licence_ending` | the page alone until A-09's bell exists | own | A-11a-02 (notices A-11a-04) |

### «ظهوري للمرضى» (`A11Profile`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (`live`, `off`, `why`, `notV`, `hidden`) | `GET /me/public-profile` (new) | | `text`, `photo`, `clinics[]` (`clinicId`, `name`, `agreed`, `listing`, `hiddenByClinic`, `page`: the doctor's own address there while listed, A-11a-03), `version`; one photo and text for every clinic, agreement per clinic (gap 18) | | own, doctor role | A-11a-02 |
| Show me, hide me (`offAsk`) | `PUT /me/public-profile/clinics/:clinicId` (new) | `commandId`, `agreed`, `expectVersion` | the read; `onlineBookings` in the question; gone within 60 s, bookings stay | 409 `stale` | own | A-11a-02 (count A-11a-04) |
| Text (`edit`, `badText`, `saved`) | `PUT /me/public-profile/text` (new) | `commandId`, `text` (≤ 500), `expectVersion` | the read | 400 `validation_failed` `reason: link`, `number`, `too_long`; the page says it while typing with the server's function | own | A-11a-02 |
| Photo (`photo`; improvement 8) | `PUT`, `DELETE /me/public-profile/photo` (new) | the image, square crop | the read; its place, size and camera data are removed | 400 `unsupported_type`, `file_too_large` (1 MB; 413 above 1 MiB); the dark or many faces hint is the browser's and never blocks; the picture is not sent anywhere for it | own | A-11a-02 |

## Contract: admin web

### «توثيق الأطباء» (`A11VerifyQueue`, `A11VerifyOne`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Queue (`queue`, `empty`) | `GET /platform/verifications` (new) | `list` (`waiting`, `places`, `licences`, `all`), `cursor`; by name: `POST /platform/verifications/search` with `name` | `counts`, `items[]` (`id`, `kind` `first`/`resent`/`change`/`place`/`licence`, name, clinic, city, `since`, `state`), oldest first | | super admin with TOTP | A-11a-02 |
| One request (`review`, `change`, `other`; gap 19) | `GET /platform/verifications/:id` (new) | | what was sent beside what is approved, `papers[]`, `clinics[]`, `openedBy` (who else, since when), `sameLicence[]` (improvement 9: name, clinic, since), `version` | | super admin with TOTP | A-11a-02 |
| A paper (gap 20) | `GET /platform/verifications/:id/papers/:paperId` (new, `no-store`) | | the image, or a PDF's pages as images; no download offered; each opening audited; `deletedAt` once gone | 404 after deletion | super admin with TOTP | A-11a-02 |
| Return (`back`, `returned`) | `POST /platform/verifications/:id/return` (new) | `commandId`, `papers[]` (`kind`, `note`), `expectVersion` | the request | 409 `already_decided` with who and when; 409 `stale` | super admin with TOTP | A-11a-02 |
| Approve (`approve`, `verified`) | `POST /platform/verifications/:id/approve` (new) | `commandId`, `specialty`, `expectVersion` | the request; the identity paper gets its deletion date (30 days) | as above | super admin with TOTP | A-11a-02 |
| Stop a request or a doctor, open again (`refuseAsk`, `refused`, `stopAsk`, `stopped`; gap 22) | `POST /platform/verifications/:id/stop`, `POST …/reopen` (new) | `commandId`, `reason`, `expectVersion` | the request, `onlineBookings`; the doctor reads the reason, a clinic's owner the state only (criterion 2); a stop is a decision, so the identity paper goes after 30 days and the degree and licence after 12 months, unless opened again; public within 60 s | as above | super admin with TOTP | A-11a-02 (count A-11a-04) |
| Branch place (`place`, `placeBack`, `placeOk`; gap 21) | `GET /platform/places/:id`, `POST /platform/places/:id/check` (new) | `commandId`, `ok`, `note`, `expectVersion` | before and after, who changed it | 409 `already_decided` | super admin with TOTP | A-11a-02 |
| A clinic's address changed by us | `GET`, `PUT /platform/clinics/:id/public-address` (new) | `commandId`, `address`, `reason`, `expectVersion` | the clinic; the old one redirects 12 months (gap 15) | 409 `address_taken` | super admin with TOTP | A-11a-02; its card on the clinic's page (`A11Address`) drawn in A-11a-03 and approved by the owner 2026-12-24 |

## Existing API met by these screens
| Found | Why it matters | Decision |
|---|---|---|
| `AppointmentSource` is `phone`, `in_person`, `walk_in` | Criterion 23 | gains `web`, `app`; `BookingSource` (staff) does not; A-11a-04 |
| `AppointmentStatus` has no waiting state and every screen, count and report reads it | A request must hold its time under A-04's constraints and not be reminded or checked in | the status stays `booked` with a new column `approval` (`waiting`, `accepted`, null); declined and unanswered are `cancelled` with their own reasons; check-in and reminders refuse `waiting`; A-11a-04 |
| A-04's constraints know appointments only | A hold must not stop reception (criterion 17) | holds live in a global table that binds public free time and booking only; the constraint decides at confirm; a member reads their own clinic's holds as marks (time and doctor), under a policy of that clinic; A-11a-04 |
| A move is one row changing its time | A move waiting for approval keeps both times (gap 8) | the asked time is its own row with `approval: waiting` pointing at the first; accept moves in one transaction; the limits count them once; the doctor's constraint would refuse an asked time over the old one, so such times are not offered in approval mode; A-11a-04 |
| `created_by`, `updated_by` and, on cancelling, `cancelled_by` are required on an appointment, with four cancel reasons | A patient and the system are not members | the actor columns take a kind (`member`, `patient`, `system`) with the user only for a member, and reasons for a patient, a decline and no answer; expand first, then the checks; A-11a-04 |
| `appointment_type.default_service_id` exists, set from the price list | The shown fee (gap 25) | reused; no new link; A-11a-02 |
| `doctor_print_profile` holds a specialty and licence as free text, per clinic | Criterion 6 keeps them the doctor's own statement | not touched; the approved specialty is a new column of the person; A-11a-02 |
| `/files/uploads` belongs to a clinic and its key | Papers belong to the person and no clinic may read them | the chunk rules are reused in own routes with the platform key and an own store; A-11a-02 |
| `GET /public/queue/:token` serves A-05's ticket page | The day's view shows the same | the ticket read answers `done` for a patient who has not arrived and nothing for a time without a number, because a ticket exists only after arrival: the pre-arrival answer is new, the rest is the same service; A-11a-04 |
| `HistoryActorKind` gains `patient` in A-09-04 | A patient cancels and moves here | reused with `channel`; A-11a-04 |
| A-09's events have no accepted or declined request | The patient is told each time (criterion 22) | events `request_accepted`, `request_declined`, `request_unanswered`, not switchable off, no wording editor row; A-11a-04 |
| A-09's platform number never starts a chat | A doctor cannot be told of a decision by WhatsApp | the page and the bell only; A-11a-02, A-11a-04 |
| No Next.js app exists | The public site | `apps/booking-web` (the name in the architecture overview) with its own Lighthouse gate and image in CI; A-11a-03 |
