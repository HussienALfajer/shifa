# A-09 screen-to-API contract

Status: Final for A-09-02 to A-09-06. Drawn in [A-09-01](../../slices/A-09-01-design-and-screen-contract.md) and approved by the owner 2026-12-24 · Date: 2026-12-24 · Owner: product owner
Companion of [spec A-09](A-09-messaging-and-verification.md) (ADR-0047). After approval a row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-08's contract](../clinical/A-08-screen-contract.md) hold unchanged: one row per screen and state, keys not Arabic text, server time, `commandId`, stale writes with `expectVersion`, `allowed[]`, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 429, 5xx), which are not repeated here. What A-09 adds:
- "Gap n" (ف) and "improvement n" are the numbered items of the A-09-01 slice file; "criterion n" is the spec's.
- **Owner** is the API slice that delivers and tests the row, A-09-02 to A-09-04. A UI slice is named only for client behaviour.
- **Nothing says "sent" before it left.** Answers count apart what goes by itself, what a member must send and whom to call; no answer calls a queued message sent.
- **Privacy.** Numbers, names, texts, codes and QR values are never in a URL, signal, log, span, error or audit row. Codes and searches go in a POST body. The one exception is a `wa.me` link, which the browser builds itself from the fields it was given (OD-158; the code in it as ADR-0036 decides).
- **Billing.** Without `billing.view` an installment message does not exist for the member: left out of lists, cards and counts, 404 on its text and actions.
- **Support** sees states only: phones, texts, names in tasks, replies and notices are null, and the text route answers 403 `support_read_only`.
- **Audit of reading.** The chart card and a text write A-03's `patient.chart_viewed` with `part: messages` (once per open); `phone-claims/find` writes `patient.phone_claim_viewed` with the charts' ids.
- **Realtime.** `GET /realtime/token` gains the channel `member:<tenant>:<member>` and answers with it alone when no branch is active or the member lacks `queue.view`; it carries `messaging.whatsapp` (owner) and `notices`. `messaging.tasks` and `messaging.replies` go on the branch's queue channel. Without a socket the pages poll as in A-05; while a QR is shown, every 3 s. A branch that is archived or not the clinic's answers the member's own channel alone; a member whose every role belongs to a branch must name an active one of theirs, or gets 403. The token change is A-09-02's.
- **Entitlement off** (`messaging.whatsapp`): `/messaging/whatsapp` answers `state: not_included`, and offers `unlink` while a number is still linked; the engine skips WhatsApp and what is left becomes tasks. The task list, the bell and verification keep working.
- **Online only:** everything here, except reading the task list as last fetched. «تم» offline waits for the connection (spec "Offline").
- **`permissions[]`** in `GET /auth/session` gains `messages.view`, `messages.send`, `messages.setup.manage`, `patients.phone.verify`. The team screen's existing list shows them as rows; no new drawing.

### Shared shapes
- **`WhatsAppState`**: `state` (`not_included`, `not_linked`, `scanning`, `linking`, `linked`, `unlinked_by_phone`, `paused`, `awaiting_resume`, `gateway_down`, `stopped_by_platform`), `phoneMasked`, `linkedAt`, `linkedBy`, `lastSeenAt`, `unseenDays` (null, or from 10), `sentToday`, `roomThisHour`, `waiting`, `pausedUntil`, `cause` (null, or `at`, `kind`, `note` of the platform's stop), `optIns` (`count`, `ofActivePatients`, `lastWeek`: active charts whose phone opted in; improvement 2), `version`, `allowed[]` (`link`, `unlink`, `link_other`, `resume`, `test`).
- **`MessageHead`**: `id`, `event` (`booked`, `moved`, `cancelled`, `reminder`, `reminder_soon`, `delay`, `delay_cleared`, `follow_up`, `installment`), `appointmentId` or null, `subjectAt`, `dueDate` (an installment or a follow-up), `channel` (null while none took it) (`inbox`, `push`, `whatsapp`, `manual`, `call`), `state` (`waiting`, `sent`, `delivered`, `read`, `failed`, `maybe`, `dropped`, `manual`, `called`), `at`, `dueAt`, `reason` (null or a key), `byName` (manual and called only).
- **`OptIn`**: `state` (`on`, `never`, `stopped`), `since`, `charts` (how many charts share the phone), `phoneVerifiedAt`.
- **`Task`**: `id`, `event`, `reason` (`no_opt_in`, `opted_out`, `failed`, `maybe_sent`, `whatsapp_stopped`, `too_late`, `no_reply`), `patient` (`id`, `name`), `phone`, `appointment` (null, or `id`, `startsAt`, `doctorName`), `dueDate` (an installment or a follow-up), `text`, `callOnly`, `taken` (null, or `memberId`, `name`, `at`; gap 4), `closesAt`, `version`, `allowed[]` (`open`, `done`, `dismiss`, `take_over`, `reopen`; a row another member took allows `take_over` alone). A `no_reply` row nobody touched has version 0 and its reminder's id; the routes take both ids.
- **`DelayAudience`**: `total`, `automatic`, `manual`, `call` (counts), `people[]` (`appointmentId`, `name`, `startsAt`, `way` `automatic`/`manual`/`call`), `text` (a sample; improvement 7), `eventOn`, `whatsapp` (`WhatsAppState.state`), `alreadyTold`.
- **`Proof`** (a phone being proven): `id`, `code`, `phrase` (by purpose: a new password has words of its own, ADR-0061; never write one into the page), `platformPhone` (the page builds the `wa.me` link and, on a desktop, its QR; improvement 10), `expiresAt`, `state` (`waiting`, `hidden_number`, `wrong_sender`, `expired`, `verified`). Bound to the device by an httpOnly cookie; the code is answered once and stored only as an HMAC.
- **`Notice`**: `id`, `kind` (`cancel_request`, `unclear_reply`, `late_reply`, `tasks_due`, `whatsapp_paused`, `whatsapp_unlinked`, `whatsapp_unseen`), `at`, `count` (grouped alike; improvement 9), `subject` (null, or `appointmentId`, `patientName`, `doctorName`, `startsAt`; null when the row stands for several; only `startsAt` for `tasks_due`), `branchId` (null for WhatsApp's own), `readAt`, `handledBy`. One row stands for one kind, day and branch; opening it reads all behind it.

## Drawings
"Shifa Screens · Clinic web", page "Proposals": `A09WhatsApp`, `A09Poster`, `A09Events`, `A09Tasks`, `A09FollowUps`, `A09Delay`, `A09Replies`, `A09Messages`, `A09Papers`, `A09Plan`, `A09Bell`, `A09VerifyPhone`, `A09Forgot`, `A09Account`, `A09Chooser`, `A09SheetComponents`, with `…Tablet` and `…Phone` where the spec names them. "Shifa Screens · Admin web": `A09ClinicMessaging`, `A09Platform` and their phones.

## Contract: the owner

### «واتساب العيادة» (`A09WhatsApp`)
| Screen · state | Route (method, path) | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Open (every state) | `GET /messaging/whatsapp` (new) | | `WhatsAppState` | 403 `forbidden` → «واتساب العيادة لمالكها وحده»; signal `messaging.whatsapp` → read again | owner; support reads, no QR | A-09-02 (+ A-09-03 `sentToday`, `roomThisHour`, `waiting`) |
| Risk text (`risk`) | `GET /messaging/whatsapp/risk` (new) | | `version`, `points[]` (keys) | | owner | A-09-02 |
| Accept and start (`scan`) | `POST /messaging/whatsapp/link` (new) | `commandId`, `riskVersion`, `replace` (true for another number) | `WhatsAppState` in `scanning`; the acceptance is stored with who and when | 409 `risk_changed` → the new text; 409 `already_linked`; 409 `stopped_by_platform`; 503 `gateway_down` | owner | A-09-02 |
| The QR (`scan`, `scanOld`, `linking`) | `GET /messaging/whatsapp/qr` (new, `no-store`) | | `value`, `renewsAt`; both null once scanned; `value` null with `renewsAt` while the gateway prepares it: read again then | after 5 minutes unscanned 409 `scan_expired` → the faded code with «رمز جديد» (gap 2), which posts `link` again; 503 only when the gateway does not answer | owner, never support | A-09-02 |
| On a phone (gap 1) | none | | the notice «افتح هذه الصفحة على جهاز آخر» | | | A-09-05 |
| Stop linking | `DELETE /messaging/whatsapp/link` (new) | `expectVersion` | `WhatsAppState` | 409 `stale` | owner | A-09-02 |
| Try it (`tryAsk`, `tested`; improvement 1) | `POST /messaging/whatsapp/test` (new), then `GET /messaging/whatsapp/test/:id` | `commandId` | `phone`, `keyword` to write to the clinic first (criterion 15); only the phone of the signed-in owner's account counts, another sender is an ordinary opt-in and the test goes on waiting; then `state` (`waiting_opt_in`, `sending`, `sent`, `delivered`, `failed`), `phoneMasked`, `text`; not counted among patients' messages | 409 `not_linked`; 429 | owner | A-09-02 (+ A-09-03 the sample text) |
| Unlink (`unlinkAsk`) | `DELETE /messaging/whatsapp` (new) | `expectVersion` | `WhatsAppState`, `movedToTasks` | 409 `stale` | owner | A-09-02 (+ A-09-03 what waits becomes tasks) |
| Another number (`other`) | the link row with `replace` | | `optIns.count` in the question: opt-ins stay with the old number | | owner | A-09-02 |
| Resume (`pausedDone`, `resumeAsk`) | `POST /messaging/whatsapp/resume` (new) | `commandId`, `expectVersion` | `WhatsAppState` | 409 `still_paused` before 24 hours; 409 `stopped_by_platform` | owner | A-09-02 |

### «الملصق والبطاقة» (`A09Poster`) and the papers (`A09Papers`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Poster A4 or A5 (improvement 3), card on the screen | `GET /messaging/opt-in` (new) | | `phone`, `link`, `keyword`, `clinicName`; printed by the browser from `@shifa/print-templates` | 409 `not_linked` → «اربط الرقم أولًا»; never in a support session | `messages.view` or owner | A-09-02 |
| QR on the ticket and receipt | the existing print answers of A-05 and A-06 | | gain `optIn` (null, or `link`, `phone`, `keyword`): null when the patient's phone is on or stopped (gap 10), or nothing is linked | a paper never waits for it | as today | A-09-02 |

### «الرسائل والتذكيرات» (`A09Events`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List, timeline (improvement 4) | `GET /messaging/events` (new) | | `items[]` (`event`, `on`, `lockedOn` for moved and cancelled, `wordings`, `waiting`), `quiet` (`from`, `to`), `whatsapp` state, `version` | | `messages.setup.manage`; support reads | A-09-03 |
| Switch (`offOne`; gap 3) | `PUT /messaging/events/:event` (new) | `commandId`, `on`, `expectVersion` | the list; switching off drops what waits (`waiting` in the read gives the count for the question) | 409 `event_locked`; 409 `stale` | `messages.setup.manage` | A-09-03 |
| Wordings, live sample (`edit`) | `GET /messaging/events/:event/wordings` (new) | | `items[]` (3 to 5 texts), `placeholders[]` (`key`, `required`), `original`, `sample`, `maxLength` 500, `version` | the shared function `messageText` draws the sample in the page and builds the text on the server | `messages.setup.manage` | A-09-03 |
| Save (`missing`, `link`, `long`, `saved`) | `PUT /messaging/events/:event/wordings` (new) | `commandId`, `items[]`, `expectVersion` | as the read | 400 `validation_failed` `reason: placeholder_missing`, `link_not_allowed`, `too_long`, `unknown_placeholder` with the wording's index; the page says it while typing | `messages.setup.manage` | A-09-03 |
| Restore (`restore`) | `POST /messaging/events/:event/wordings/restore` (new) | `commandId`, `expectVersion` | as the read | 409 `stale` | `messages.setup.manage` | A-09-03 |

## Contract: reception

### «رسائل بانتظار الإرسال» (`A09Tasks`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List (`list`, `stopped`, `empty`) | `GET /messaging/tasks` (new) | `branchId`, `filter` (`all`, `whatsapp`, `call`), `cursor` | `items[]` (`Task`, soonest first), `counts` per filter, `whatsapp` state for the banner, `nextCursor` | signal `messaging.tasks` → read again | `messages.send`; support reads | A-09-04 |
| Installments (`billing`) | the same read | | rows with `event: installment` only for `billing.view` | | + `billing.view` | A-09-04 |
| «ذُكّروا ولم يردّوا» (`quiet`; improvement 6) | the same read, `filter: no_reply` | | reminded, unanswered, still booked, appointment within 24 hours; not part of `all` nor of the count in the menu | | `messages.send` | A-09-04 |
| Count beside «الرسائل» | `GET /messaging/tasks/count` (new) | `branchId` | `count` | without the permission the menu item is hidden | `messages.send` | A-09-04 |
| «افتح واتساب», taken by another (gap 4) | `PUT /messaging/tasks/:id/taken` (new) | `expectVersion`, `takeOver` | `Task`; the browser builds the `wa.me` link from `text` | 409 `taken` with who and when → the row says so, «أكملها أنا» sends `takeOver`; 409 `task_closed` | `messages.send` | A-09-04 |
| «هل أُرسلت؟» no, or «أعدها» | `DELETE /messaging/tasks/:id/taken` (new) | | `Task` | | the taker | A-09-04 |
| «تم» | `POST /messaging/tasks/:id/done` (new) | `commandId`, `way` (`whatsapp`, `call`) | the message becomes `manual` or `called`, with the member; a `no_reply` reminder stays as it was sent | 409 `taken` by another; 409 `task_closed` → «أُغلقت: مضى موعدها» | `messages.send` | A-09-04 |
| «تجاهل» and «تراجع» (`skipped`; gap 5) | `POST /messaging/tasks/:id/dismiss`, `POST …/reopen` (new) | `commandId` | dismissed: never sent, the appointment can still be messaged | `moved` and `cancelled` ask first; 409 `task_closed` on a reopen after the time passed | `messages.send` | A-09-04 |
| «أرسلها بالتتالي» (`run`; improvement 5) | the rows above, one after another | | client order, each row still taken and answered by itself | | | A-09-06 |

### «متابعات لم تُحجز» (`A09FollowUps`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| List (`list`, `empty`) | `GET /messaging/follow-ups` (new) | `branchId`, `cursor` | `items[]` (`visitId`, `patient`, `fileNumber`, `phone`, `doctorId`, `doctorName` (names, phone and file number null in a support session; the phone, file and doctor added by A-09-06 for «اتصال» and «احجز»), `date`, `overdueDays`, `optIn`, `lastReminder` (null, or `at`, `state`), `remindable`), `total`, `eventOn`, `nextCursor`; from 3 days before to 14 days after the date (gap 7); no clinical text; `overdueDays` is below 0 before the date | | `messages.send` | A-09-04 |
| Send (`picked`, `sent`) | `POST /messaging/follow-ups/remind` (new) | `commandId`, `visitIds[]` (≤ 50) | `queued`, `manual` (became tasks), `skipped[]` (`visitId`, `reason` `booked`, `reminded_recently` (4 days), `opted_out`, `event_off`) → «أُرسلت رسالتان، وواحدة تنتظر أن ترسلها بيدك» | | `messages.send` | A-09-04 |
| Book | A-04's booking with `followUpOfVisitId` (A-07) | | the row goes | | `appointments.manage` | A-07-06 (existing) |

### The follow-up interval in the visit (A-07's screen, no new drawing)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The interval picked or removed | `PUT /clinical/visits/:id/follow-up` (new) | `commandId`, `interval`, `date`, or `interval: null` | `plannedFollowUp` | allowed after signing too, as booking is; the visit's version does not move, the last save wins; 404 | `clinical.notes.write`, own visit | A-09-03 |
| Read again | `GET /clinical/visits/:id` (A-07) | | gains `plannedFollowUp` (null, or `interval`, `date`) beside `followUp`, which keeps its required appointment | a bundle's planned follow-up writes here; undoing the bundle returns what was before | `clinical.notes.view` | A-09-03 |

### Delay dialog of A-05 (`A09Delay`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Who would be told (`ask`, `names`, `late`, `waDown`, `evOff`) | `POST /queue/:queueId/delay/audience` (new) | `minutes` | `DelayAudience` | a failure hides the block; the delay itself can still be recorded | `queue.manage`; names and send need `messages.send` | A-09-03 |
| Record, with or without telling (`result`, `second`) | `PUT /queue/:queueId/delay` (A-05) | gains `notify` (default false) | gains `told` (null, or `automatic`, `manual`, `call`, `callList[]` (`appointmentId`, `name`, `phone`, `startsAt`)); a second delay replaces what still waits | A-05's; people to call also stay as `too_late` tasks | `queue.manage` + `messages.send` for `notify` | A-09-03 |
| The card after it (`board`) | `GET /queue/today` | | the card's `delay` gains `told` (`sent`, `total`, `manual`, `call`) | | `queue.view` | A-09-03 |
| Clearing after telling (`undo`; gap 15) | `DELETE /queue/:queueId/delay` (A-05) | gains `notify` | `told`: only those the first message reached; what still waits is dropped | | as above | A-09-03 |
| Offline | A-05's offline delay | | on reconnect the board offers `notify` with a fresh audience | | | A-09-06 |

### Replies in the queue and appointment (`A09Replies`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| «ردود تحتاجك» (`queue`, `late`, `clear`) | `GET /messaging/replies` (new) | `branchId` | `items[]` (`id`, `kind` `cancel_request`/`unclear`/`late`, `appointment` (`id`, `startsAt`, `doctorName`, `state`, `updatedAt`), `patient`, `at`); empty → no card | signal `messaging.replies`; any cancel, move, confirmation or arrival closes the open reply, with or without `replyId` | `messages.send` | A-09-04 |
| Marks on rows | `GET /queue/today`, `GET /appointments/:id`, the calendar reads | | the appointment gains `reply` (null, `cancel_requested`, `unclear`), `confirmedVia` | | as today | A-09-04 |
| Accept (`accepted`) | `POST /appointments/:id/cancel` (A-04) | `reason: patient_request`, gains `replyId`, `expectedUpdatedAt` | the detail; the freed place (`doctorId`, `startsAt`, `minutes`) → «احجز المكان لمريض آخر» opens A-04's booking (improvement 8); the patient is told by the `cancelled` event | A-04's; 409 `reply_handled` with who | `appointments.manage` + `messages.send` | A-09-04 |
| Keep it (`kept`; gap 8) | `POST /messaging/replies/:id/keep` (new) | `commandId` | the reply closed, «لم تُرسل رسالة، اتصل بها» | 409 `reply_handled` | `messages.send` | A-09-04 |
| Unclear (`unclear`; gap 9), late | `POST /messaging/replies/:id/seen` (new), or `POST /appointments/:id/confirm` (A-04; gains `replyId`) | `commandId`; for confirm `channel`, `expectedUpdatedAt`, `replyId` | closed; the text is never answered, because it is not kept | 409 `reply_handled`; A-04's | `messages.send`; confirm `appointments.manage` too | A-09-04 |
| Confirmed by itself (`confirmed`) | the appointment's history | | `confirmed`, `channel: whatsapp`, `actorKind: patient` (new value) | | `appointments.view` | A-09-04 |

### «الرسائل» in the chart and the appointment (`A09Messages`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Chart card (`enabled`, `never`, `out`, `problems`, `family`, `verifiedOne`, `fresh`) | `GET /patients/:id/messages` (new) | `cursor` | `optIn` (`OptIn`), `items[]` (`MessageHead`), `nextCursor` | | `messages.view` + the chart; a doctor finds none of a colleague's appointments (OD-155), and installments only of patients they treat | A-09-04 |
| Appointment card (`appt`, `apptNever`) | `GET /appointments/:id/messages` (new) | | the same, this appointment only | | `messages.view` + the appointment; a doctor their own | A-09-04 |
| A text (`text`) | `GET /messaging/messages/:id/text` (new, `no-store`) | | `text`, rebuilt from the version and fields | 404 | as its card | A-09-04 |
| QR for the patient (`qr`) | `GET /messaging/opt-in` (above) | | | | `messages.view` | A-09-02 |
| Send again from the appointment (gap 5) | `POST /appointments/:id/messages` (new) | `commandId`, `event` (`reminder`, `moved`, `cancelled`) | `message` (`MessageHead`) and `task` (null, or the `Task` it became) | 409 `already_waiting`; 409 `already_sent` (sent, delivered, read, by hand or by call; criterion 3); after `maybe` only as a task, with the doubt said; 409 `not_true_now` (the appointment changed) | `messages.send` | A-09-04 |

### «الإشعارات» (`A09Bell`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Badge | `GET /me/notices/count` (new) | | `unread` | signal `notices` (member channel, no content) | any member | A-09-04 |
| List (`unread`, `allRead`, `owner`, `empty`) | `GET /me/notices` (new) | `cursor` | `items[]` (`Notice`), 30 days (gap 11); each kind by its permission: replies and tasks `messages.send` in the held branches, WhatsApp the owner | | any member | A-09-04 |
| Open one, mark all (improvement 9) | `POST /me/notices/read` (new) | `ids[]` or `upTo` (the newest seen) | `unread` | | own | A-09-04 |

### «توثيق رقم المريض» (`A09VerifyPhone`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Scan or type (`start`, `scan`, `wrong`, `expired`) | `POST /patients/phone-claims/find` (new) | `code` | `claimId`, `phone`, `expiresAt`, `charts[]` (`patientId`, `name`, `fileNumber`, `sex`, `birthDate`, `birthDateEstimated`; the page works out the age) → `one`, `many`, `none` | 404 `code_unknown`; 410 `code_expired`; 429 | `patients.phone.verify` | A-09-02 |
| Confirm (`done`; gap 12) | `POST /patients/phone-claims/:id/confirm` (new) | `commandId`, `personPresent: true` | `verifiedAt`; serves every chart on the phone, links none | 409 `claim_used`; 410 `code_expired` | `patients.phone.verify` | A-09-02 |
| No chart (`none`) | A-03's search and new chart | | | | `patients.manage` | existing |
| The claim itself | the service call `createClaim` | | the patient app's route comes with A-11; here a simulated device proves it | | | A-09-02 |

## Contract: accounts and money

### «نسيت كلمة المرور», «توثيق رقمي», the chooser (`A09Forgot`, `A09Account`, `A09Chooser`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Number (`number`) | `POST /auth/password-reset` (new) | `phone` | 201 `Proof` for every well-formed number, with or without an account, in comparable time | 429 `rate_limited` with `until` (`many`; the envelope's field, new for this code), counted by device and address, never by the number; 503 `verification_down` → the owner's path | public | A-09-02 |
| Waiting (`wait`, `late`, `hidden`, `other`, `expired`) | `GET /auth/password-reset/:id` (new) | | `state`, `result` (null, or `can_set`, `not_here`); the page reads every 3 s and says «لم تصل بعد» after 60 s | another device → 404 | the same device | A-09-02 |
| Owner or unknown number (`noWay`; gap 13) | the read above | | `not_here`: one answer for both | | | A-09-02 |
| New password (`newPass`, `badPass`, `mismatch`, `done`) | `POST /auth/password-reset/:id/complete` (new) | `password` | 204; every session ends, no sign-in; TOTP is still asked at sign-in | 400 `password_too_short`, `password_common`, `password_contains_phone`; 410 `proof_expired` (10 minutes after the proof) | the same device | A-09-02 |
| «بياناتي» (`no`, `yes`) | `GET /me` (A-01) | | gains `phoneVerifiedAt` | | own | A-09-02 |
| Prove my phone (every dialog state) | `POST /me/phone/verification`, `GET /me/phone/verification/:id` (new) | | `Proof`; `verified` sets `phoneVerifiedAt` | as above | own | A-09-02 |
| Invitation in the chooser (`verified`, `unverified`, `expired`) | `GET /me/clinics` (A-01b) | | `invitations[]` gain `canAnswer`, `expired` | | own | A-09-02 |
| Accept, decline | `POST /me/invitations/:id/accept`, `POST …/decline` (new) | | the clinics | 409 `phone_unverified` (closes OD-91's wait); 410 `invitation_expired` | own, verified | A-09-02 |

### «التذكير بالأقساط» (`A09Plan`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Read (`on`, `off`, `clinicOff`, `view`) | `GET /billing/invoices/:id` (A-06) | | `plan` gains `reminders` (`on`, `clinicOn`), each installment `reminder` (null, or `dueOn`, `state`, `at`) | | `billing.view` | A-09-03 |
| «لا تذكّر» | `PUT /billing/invoices/:id/plan/reminders` (new) | `commandId`, `on`, `expectVersion` | the invoice; one audit row; the plan's own version does not rise | 409 `stale` | the permission that edits the plan | A-09-03 |

## Contract: admin web

### «الرسائل» of a clinic (`A09ClinicMessaging`) and «واتساب المنصة» (`A09Platform`)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors and statuses → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Clinic health (every state) | `GET /platform/clinics/:id/messaging` (new) | | the state without the number, `warnings30d`, `hiddenNumbers` (messages, not people), `optIns`, `days[]` (`date`, `sent`, `failed`, 30) | nothing about a patient, tested | super admin | A-09-02 (+ A-09-03 `days`) |
| Stop, allow (`stopAsk`, `stopped`) | `PUT /platform/clinics/:id/messaging/stop` (new) | `commandId`, `expectVersion`, `stopped`, `reason` (required to stop) | the read, `movedToTasks`; the owner reads the reason | 409 `stale` | super admin | A-09-02 (+ A-09-03 what waits) |
| Platform number (`linked`, `fresh`, `scan`, `down`, `unlinkAsk`) | `GET /platform/messaging`, `POST`, `DELETE …/link`, `GET …/qr` (new) | `commandId` | `number` (state, masked, `lastSeenAt`, `today`: `verified`, `incomplete`, `hidden`), `clinics` (`linked`, `sentToday`, `failedToday`), `attention[]` (improvement 11: `clinicId`, `name`, `state`, `since`), `stoppedAll` | as the clinic's link | super admin with TOTP | A-09-02 (+ A-09-03 `sentToday`, `failedToday`) |
| Stop all, allow again (`stopAll`, `allStopped`, `resumeAsk`; gap 14) | `PUT /platform/messaging/stop-all` (new) | `commandId`, `stopped`, `reason` (both ways) | `waiting` before the question; verification goes on; clinics WhatsApp warned stay paused until their owner resumes | | super admin with TOTP | A-09-02 (+ A-09-03 `waiting`, what waits) |

## Existing API met by these screens
| Found | Why it matters | Decision |
|---|---|---|
| A visit's follow-up exists only once booked: the interval the doctor picks is a filter for free times and is lost (`VisitFollowUp` always carries its appointment); only an applied bundle keeps a planned one | Criterion 9 lists follow-ups nobody booked; almost none would be found | Choosing an interval in the visit saves it (rows above): the same control, no new drawing; A-09-03, screen in A-09-06 |
| `HistoryActorKind` is `member` or `system` | A reply confirms without a member | gains `patient`; A-09-04 |
| `POST /appointments/:id/confirm` already takes `whatsapp` | A confirmation typed by staff and one by reply must differ | `actorKind` tells them apart; A-09-04 |
| `PUT /queue/:queueId/delay` moves expected times and counts who is affected, told or not | The screen must not claim that anyone was told | `notify` and `told` beside it; A-05's behaviour is unchanged without `notify`; A-09-03 |
| `my-invitations.service` refuses because phones are unverified | OD-91 waits for this | the two routes above, and new policies: a verified phone reads its own expired invitations and answers one by id (today only live ones, and only by the link's token); isolation cases; A-09-02 |
| `phoneNumberVerified` is written `false` at account creation | Better Auth must not treat a proven phone as a sign-in method by itself | one service writes it, with `phoneVerifiedAt`; a changed phone clears it; A-09-02 |
| Tickets and receipts print from their own answers, also offline | The QR must not delay a paper | `optIn` in the answer and the offline snapshot; A-09-02 |
| Signals carry kinds, ids and integers only | The bell and lists refresh without content | four new kinds and the `member` channel ("How to read"); the token rule needs a branch and `queue.view` today, which would leave an owner without a branch waiting on a scanned QR; A-09-02 |
| `POST /team/members` can show which phones have an account (backlog, A-01-04 M1) | A-09 was named as the time to revisit it | 30 adds, new links and phone edits together per clinic and hour, then 429 `rate_limited` with `until` on the three routes; a warning with the clinic's id in the platform's log; A-09-02 |
