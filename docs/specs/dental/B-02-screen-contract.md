# B-02 screen-to-API contract

Status: Draft (clinic parts approved by the owner on 2026-12-29; the app's part waits) · Date: 2026-12-29 · Owner: product owner
Companion of [B-02a](B-02a-treatments-and-plans.md), [B-02b](B-02b-charging-and-installments.md) and [B-02c](B-02c-consents.md). Drawn in [B-02-01](../../slices/B-02-01-design-and-screen-contract.md). A row changes only in the slice that owns it, with the drawing updated and the owner told.

## How to read and use it
The rules of [A-07's contract](../clinical/A-07-screen-contract.md) hold: one row per screen and state, keys not Arabic text, server time, `commandId` on every write, and the shared answers (401, 403 `forbidden`, 403 `support_read_only`, 404, 5xx), which are not repeated. What B-02 adds:
- "a n", "b n" and "c n" are criteria of B-02a, B-02b and B-02c. **Owner** is the API slice that delivers and tests the row. "client" is behaviour without a route.
- **The rules live in one pure package** (`packages/dental-plans`): which treatments fit a record, the state of a plan, which records are held, totals, the spread of a discount, the cut of a schedule, what a consent covers. Screen and server call the same functions; the server's answer wins. Amounts go through `@shifa/money`.
- **Money on the wire** is `Money` of A-06 (minor units as strings, one currency). Totals are always a list, one per currency. An equivalent is computed by the client from `GET /billing/rates/now` and marked «للاطلاع».
- **Entitlement off** (`pack.dental`): reads, prints and collecting work; every other write answers 403 `feature_unavailable`.
- **No treatment, tooth, price or name** in a URL, a log, a signal, a push or an audit row.
- **`expectVersion`** is on every write that changes a plan, an answer, an invoice or a consent; an older one answers 409 `stale` with the current state.

### Shared shapes
- **`DentalService`** (what a `Service` of A-06 gains): `dental` (null, or `readyKey` of Shifa's list, `fits[]` (`item`, `details[]`), `teeth[]` (`front`, `premolar`, `molar`, `milk`), `per` (`tooth`, `unit`, `quadrant`, `arch`, `mouth`, `visit`), `minutes`, `lab`, `consentKind` or null, `nameEn`, `plain`: what the patient reads).
- **`PlanItem`**: `id`, `serviceId`, `name`, `plain`, `recordIds[]` (the planned records; empty when not on the chart), `teeth[]`, `area`, `phase`, `count`, `per`, `unitPrice`, `priceSource` (`branch`, `clinic`), `discount`, `net` (after its part of the total's discount), `choice` (`groupId`, `recommended`) or null, `state` (`draft`, `offered`, `accepted`, `declined`, `expired`, `done`, `cancelled`, `impossible`), `doneOn`, `charged` (null, or `invoiceId`, `by` `visit` or `agreement`), `appointment` (null, or `id`, `startsAt`), `consent` (null: needs none; or `none`, `signed`, `refused`, `withdrawn`, `old`, with its day), `allowed[]`. Money fields are absent without `billing.view`.
- **`DentalPlan`**: `id`, `version`, `name`, `state` (`draft`, `offered`, `accepted`, `part`, `declined`, `expired`, `completed`, `stopped`), `dentist` (`id`, `name`, `active`), `branchId`, `phases[]`, `items[]`, `totals[]` (`currency`, `before`, `net`, `accepted`), `totalDiscounts[]`, `offer` (null, or `number`, `offeredAt`, `validUntil`, `documentId`), `draftOf` (a change of an offer not offered yet: its items, or null), `answers[]` (`at`, `offerNumber`, `how` `signed`, `spoken`, `app`, `byName`, `guardian`, `items[]` with `yes`, `no` or `open`), `app` (`Release` of A-11b and `sentOffer`), `stopped` (`at`, `byName`, `reason`), `allowed[]` (`write`, `offer`, `answer`, `send`, `stop`, `take_over`, `agree`).
- **`DeskPlan`** (a 22): `id`, `name`, `state`, `dentistName`, `branchId`, `validUntil`, `items[]` (`id`, `name`, `teeth[]`, `area`, `phase`, `net`, `state`, `minutes`, `appointment`), `totals[]`. No draft, record id, diagnosis, note, reason, consent or chart field exists in the type.
- **`PlanCopy`** (what the patient gets): `offerNumber`, `clinicName`, `doctorName`, `validUntil`, `phases[]`, `items[]` (`id`, `plain`, `name`, `teeth[]` with words, `net`, `before` when a discount was given, `choice`, `state`, `doneOn`, `charged`, `mark` `new` or `price_changed` with `was`, or null), `totals[]`, `state` (`open`, `answered`, `completed`, `expired`, `newer_not_sent`, `stopped`), `mayAnswer` and, when false, `whyNot` (`other_adult`, `phone_unproven`, `expired`, `newer_not_sent`, `stopped`).
- **`PlanAccount`** (b 16): per currency `agreed`, `done`, `invoiced`, `paid`, `left`, `prepaid`, `overdue` (null, or `amount`, `since`); `invoices[]` (A-06's summary with `kind` `visit` or `agreement` and the next installment).
- **`InvoiceReduction`**: `number`, `at`, `byName`, `reason`, `lines[]` (`lineId`, `units`, `amount`), `total`, `excess` (null, or `amount`, `as` `refund` or `credit`, `movementId`).
- **`Consent`**: `id`, `version`, `kind`, `state` (`draft`, `with_patient`, `signed`, `on_paper`, `refused`, `withdrawn`, `cancelled`), `number`, `items[]` (names and teeth as they were), `text` (`source` `clinic` or `shifa`, `version`), `line` (≤ 500), `signedBy` (`name`, `relation`, `whyNotPatient`), `signedAt`, `validUntil`, `dentistName`, `presentName`, `documentId`, `photoId`, `reason`, `allowed[]`.

## Drawings
The prototype `spikes/s8-charts/prototype` (`vite build --mode plans`, one file). Approved states are pictures in `design/screens/dental-plans/`.

## Contract

### Treatments and prices («الأسعار والخدمات»)
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The list, no price, switched off (`list`, `list-empty`) | `POST /billing/services/search` (A-06) | gains `dental` (true: only these) | `Service` gains `dental`; `unpriced` is `price` null, which only a dental service may have, and only until it is priced | | `billing.setup.manage`; a dentist reads it by `GET /clinical/dental-services` | B-02-02 |
| Picking from Shifa's list (`list-pick`) | `GET /billing/services/dental-ready` (new); `POST /billing/services/dental` (new) | `commandId`, `picks[]` (1–60: `readyKey`, `price` or null, `currency`) | the ready list with `taken`; the services made, all or none | 409 `name_taken` → the row | `billing.setup.manage`, `pack.dental` | B-02-02 |
| Many prices at once | `PUT /billing/services/prices` (new) | `commandId`, `rows[]` (`id`, `expectVersion`, `price`, `currency`) | the rows; a history line each | 409 `stale` with the ids, nothing saved | `billing.setup.manage` | B-02-02 |
| Dental details of one treatment | `PUT /billing/services/:id` (A-06) | gains `dental` | `ServiceDetail` | 409 `currency_in_use`: a branch may not switch off a currency an accepted treatment or an unpaid plan invoice holds; `plans[]` says which | `billing.setup.manage` | B-02-02 |
| Length of an offer | `GET`, `PUT /billing/settings` (A-06) | gains `offerDays` (1–365, default 30) | the same | | `billing.setup.manage` | B-02-02 |

### The plan
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| «الخطط»: none, several, left, read, no prices, loading, error, denied | `GET /clinical/patients/:id/plans` (new) | | `plans[]` (`DentalPlan`), `treatments[]` (active, priced, with the member's last choice first), `free[]` (planned records in no plan, each with the treatments that fit) , `held[]` (record, plan name) | 403 → «لا يحق لك رؤية الخطط» | `clinical.notes.view`, «مرضاي فقط»; prices with `billing.view` | B-02-02 |
| From the chart; second plan whose teeth are held (`make`, `make-held`) | `POST /clinical/patients/:id/plans` (new) | `commandId`, `name`, `branchId`, `records[]` (`recordIds[]`, `serviceId`) | `DentalPlan` draft | 409 `record_held` with the plan; `record_changed` → the list again; 400 `no_price` | dentist, `clinical.notes.write`, `pack.dental`; no visit needed | B-02-02 |
| Adding (`add`, `add-outside`), phases, alternatives, discounts (`discount`, `discount-limit`), names, order | `PUT /clinical/plans/:id` (new) | `commandId`, `expectVersion`, `name`, `phases[]`, `items[]` (the whole draft), `totalDiscounts[]` | `DentalPlan`; on an offered plan the changes stand in `draftOf` and the offer stays as it is | 409 `stale` (`conflict`: the other's version beside mine); 403 `discount_limit` with the limit → «يحتاج موافقة»; 409 `record_held`; 400 `choice_size` (2–3) | as above; a colleague after taking over | B-02-02 |
| Discard the changes of an offered plan | `DELETE /clinical/plans/:id/draft` (new) | `commandId`, `expectVersion` | `DentalPlan` | | as above | B-02-02 |
| Taking over (`left`) | `POST /clinical/plans/:id/take-over` (new) | `commandId`, `expectVersion` | `DentalPlan`, audited | | a dentist of the clinic | B-02-02 |
| Offering (`offer`) | `POST /clinical/plans/:id/offer` (new) | `commandId`, `expectVersion`, `validUntil` | `DentalPlan` with the numbered offer; the discount on the total is spread here; the document of A-08 is issued with it | 409 `record_ended`, `service_off` with the items; 400 `empty_plan` | dentist, `clinical.notes.write` | B-02-02 |
| Printing (`paper`) | `GET /clinical/plans/:id/paper`, `POST /clinical/documents/:id/prints` (A-08) | `day` | `PageData` with a new kind `dental_offer`; a print of a kept offer is marked as a copy | | `billing.view` beside A-08's keys, or `dental.plans.view` | B-02-02 |
| The patient's answer (`answer`, `answer-minor`) | `POST /billing/plans/:id/answers` (new) | `commandId`, `offerNumber`, `items[]` (`id`, `answer` `yes`, `no`, `open`), `how` (`signed`, `spoken`), `signature`, `guardian` (`name`, `relation`) | `DentalPlan` or, for reception, `DeskPlan`; one signature belongs to exactly these answers | 409 `offer_changed`, `offer_expired`, `plan_stopped`, `item_charged`; 400 `one_of_choice`, `guardian_needed` | `dental.plans.accept` | B-02-02 |
| A tooth of the plan was extracted (`impossible`) | the reads above | | `state` `impossible`; `charged` tells whether it waits in the review list | | | B-02-02 |
| Stopping what is not charged (`stop-light`) | `POST /clinical/plans/:id/stop` (new) | `commandId`, `expectVersion`, `items[]` (absent: the whole plan), `reason` | `DentalPlan` | 409 `item_charged` → the stop of the next section; 409 `item_done` | dentist, `clinical.notes.write` | B-02-02 |

### Sending, and reception
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Preview, send, no account, withdrawn, a newer offer not sent (`send`, `no-account`, `newer`) | `GET /clinical/plans/:id/release/preview`; `PUT /clinical/plans/:id/release`; `POST /clinical/plans/:id/release/withdraw` (new) | `commandId`, `expectVersion`, `offerNumber` | `PlanCopy`; `Release` (A-11b) with `openedAt` | 409 `not_offered`, `offer_changed`, `offer_expired`, `patient_archived` | `clinical.release`, the responsible dentist | B-02-04 |
| The plan at reception (`desk`, `desk-offered`, `desk-expired`, `desk-none`, `desk-missed`) | `GET /billing/patients/:id/plans` (new) | | `plans[]` (`DeskPlan`), only offered or later | | `dental.plans.view` | B-02-04 |
| Booking from it (`desk-book`) | `GET /calendar/free-time`, `POST /appointments` (A-04) | gains `planItemIds[]`; dentist, branch and `durationMinutes` (the sum) are filled by the client | the appointment; the items show it until it is cancelled, missed or ends without them done | 409 `item_not_accepted`, `item_booked` | A-04's booking with `dental.plans.view` | B-02-04 |
| «ردود جديدة من التطبيق» and its count (`answers`, `answers-none`, `home`) | `GET /billing/plan-answers`, `POST /billing/plan-answers/:id/handled` (new); `GET /home` gains `planAnswers` | `commandId` | `rows[]` (`patient`, its phone, `planId`, `at`, `yes[]`, `no[]`, `open[]`, `takesBack`: an appointment that stays), those with `takesBack` first | 409 `already_handled` with who and when | `dental.plans.accept` | B-02-04 |

### «خطة العلاج» in the patient app
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The row in «ملفي» (`app-file`) | `GET /patient/papers` (A-11b) | | `Paper` gains the kind `plan` and `mark` (`waits_for_answer`, `new`, `expired`); answered only to an app version that knows it | | patient; file | B-02-04 |
| Reading in every state (`app-offered`, `app-accepted`, `app-part`, `app-completed`, `app-expired`, `app-again`, `app-newer`, `app-stopped`, `app-other`, `app-child`, `app-unproven`) | `GET /patient/papers/:id` (A-11b) | | gains `plan` (`PlanCopy`); kept on the phone once opened | 410 `withdrawn` → the copy is erased (`app-withdrawn`) | patient; file | B-02-04 |
| The code for an unproven phone (`app-code`) | A-11b's code of the account | | | | | A-11b |
| Last page, sending the answer, changing it, taking back a booked treatment (`app-choice`, `app-last`, `app-sent`, `app-change`, `app-take-back`) | `POST /patient/plans/:id/answers` (new) | `commandId`, `offerNumber`, `items[]` (`id`, `yes`, `no`, `open`), `lockProven` | `PlanCopy` and `stillBooked[]` (appointments of what was taken back; they stay) | 409 `offer_changed` with the newer `PlanCopy` (`app-late`: nothing was sent; choices on what did not change stay on the page), `offer_expired` (`app-late-expired`), `newer_not_sent`, `withdrawn`, `plan_stopped`, `item_charged` (that row is read only); 403 `phone_unproven`, `other_adult`, `lock_needed`; 429 | the holder, or a parent for a child under 18 | B-02-04 |
| The lock before sending (`app-lock`), only with «قفل ملفي الطبي» on | client: the phone's own lock, then `lockProven` | | | failing or closing it returns to the last page with the answers | | B-02-06 |
| Offline while reading, or while sending (`app-offline`, `app-lost`); loading; error | client | | | answers stay on the page; it says that the arrival is not known, and the same `commandId` is sent again | | B-02-06 |
| Push | A-11b's `paper` notice | | no treatment, no price | | | B-02-04 |

### «تم اليوم» and the account
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| Done: from the plan, without one, several fit, none, one unit more, on an agreement, not accepted, offline, no prices (`today-*`) | `POST /clinical/visits/:id/teeth` (B-01) | `mark_done` gains `charge` (`planItemId` or `serviceId` or `free`, `count`) and `consentAnswer` (`went_on`) | each `applied[]` gains `charge` (null, or `invoiceId`, `lineId`, `amount`, `how` `added`, `in_agreement`, `free`, `waits_for_price`, `waits_for_review`) and `consent` as kept | in `refused[]`: `needs_charge` with the treatments that fit → the question; `needs_consent_answer` with `consent` → the warning; the record and the line are written together or not at all | as B-01; amounts with `billing.view` | B-02-07 |
| Undo; undo after the invoice went out (`today-issued`) | the same route, `undo` | | `charge.how` `line_removed` or `waits_for_review` | | as B-01 | B-02-07 |
| «اتفاق تقسيط» (`agree`, `agree-one`, `agree-gap`, `agree-done`) | `POST /billing/plans/:id/agreement` (new) | `commandId`, `expectVersion`, `itemIds[]`, `perCurrency[]` (`currency`, `downPayment`, `installments[]` (`dueDate`, `amount`)) | `invoices[]` (A-06's `Invoice`), one per currency | 400 `does_not_add_up` with the difference; 409 `item_charged`, `item_not_accepted`, `stale` | `billing.charge` | B-02-07 |
| The plan's account (`account`, `account-late`, `account-none`) | `GET /billing/plans/:id/account` (new) | | `PlanAccount`; the patient's head gains `overdue` with `billing.view` | | `billing.view` | B-02-07 |
| Stopping or taking off what is charged: before and after (`stop`, `stop-one`, `stop-mixed`, `stop-no-refund`, `stop-denied`) | `POST /billing/plans/:id/stop/preview` (new) | `itemIds[]` | per currency `before`, `reduction`, `after`, `paid`, `excess`, `left`; `schedule[]` before and after; `cancelled[]` (not charged); `mayRefund`; `versions` | 403 → who may; 409 `item_done` | `billing.void` | B-02-07 |
| Confirming it (`stop-clash`, `stop-done`) | `POST /billing/plans/:id/stop` (new) | `commandId`, `versions`, `itemIds[]`, `reason`, `excessAs` (`refund`, `credit`) | `DentalPlan`, `InvoiceReduction[]`, the refund's receipt | 409 `stale` (a payment came) → the preview again; 409 `no_open_session` as A-06's refund; 403 `refund_forbidden` | `billing.void`; `billing.refund` for `refund` | B-02-07 |
| The invoice after a reduction | `GET /billing/invoices/:id` (A-06) | | `Invoice` gains `reductions[]`, `due` (total less reductions) and `planName` | | as A-06 | B-02-07 |
| «حسابات تحتاج مراجعة» (`review`, `review-desk`, `review-none`) | `GET /billing/reviews`, `POST /billing/reviews/:id/end` (new) | `commandId`, `how` (`charge` with `serviceId` and `price`, `reduce` with `reason` and `excessAs`, `leave` with `reason`) | `rows[]` (`patient`, `treatment`, `cause` `not_charged`, `not_done`, `impossible`, `no_price`, `day`, `invoice`, `allowed[]`) | 409 `ended` with who and how | `billing.charge`; `reduce` as stopping | B-02-07 |

### Consents
| Screen · state | Route | Request fields | Response fields → what they drive | Errors → screen behaviour | Access | Owner |
|---|---|---|---|---|---|---|
| The list in the visit and the plan (`consents`) | `GET /clinical/patients/:id/consents` (new) | | `needs[]` (treatment, teeth, kind, state), `consents[]` | | `clinical.notes.view` | B-02-09 |
| New; several of one kind; no text (`consent-new`, `consent-no-text`) | `POST /clinical/patients/:id/consents` (new) | `commandId`, `planItemIds[]` or `recordIds[]`, `kind` (or `general`), `line` | `Consent` draft with the text it will show | 409 `no_text` with what is offered instead; 400 `one_kind` | dentist, `clinical.notes.write` | B-02-09 |
| Handing the tablet over (`page*`) | `POST /clinical/consents/:id/hand-over` (new) | `commandId`, `expectVersion` | `text`, names and teeth, and a token that opens this page alone; the server locks the session: every other route answers 423 `with_patient` in every tab (`page-locked`) | 409 `stale` | dentist; assistant with `dental.chart.assist` | B-02-09 |
| Signing: self, guardian, cannot sign; left without signing (`page-sign`, `page-guardian`, `page-unable`, `page-left`, `page-thanks`) | `POST /consent-page/sign`, `POST /consent-page/leave` (new) | `commandId`, `name`, `relation`, `whyNotPatient`, `signature` | `number`, `signedAt` | 400 `empty_signature`, `guardian_needed`; 5xx and offline (`page-offline`): nothing kept, the strokes are cleared | the page's token only | B-02-09 |
| Taking it back (`page-back`) | `POST /consent-page/return` (new) | the member's password | the session opens at the visit | 401 `wrong_password`, 429; signing out is always possible | the member of the session | B-02-09 |
| On paper: print, attach, confirm (`consent-paper`, `consent-photo`) | `POST /clinical/consents/:id/print`, `POST /clinical/consents/:id/paper` (new) | `commandId`, `attachmentId`, `signedOn` | `PageData` with empty lines; `Consent` `on_paper` | 400 `future_date`, `photo_missing` | as handing over; print with `clinical.documents.print` | B-02-09 |
| Refusal, withdrawal, cancelling (`consent-refused`, `consent-withdraw`, `consent-cancel`) | `POST /clinical/consents/:id/refuse`, `/withdraw`, `/cancel` (new) | `commandId`, `expectVersion`, `reason`, `on`, `signature` (refusal, optional) | `Consent` | 409 `stale`; 400 `reason_needed` (cancel) | dentist, `clinical.notes.write` | B-02-09 |
| The warning at «تم اليوم» (`warn*`) | the write of `today-*` | | `needs_consent_answer` with `none`, `refused`, `withdrawn`, `old`; what is kept is that same word, who and when. Offline the client asks from what it has and says so | | | B-02-07 asks, B-02-09 fills |
| Reading one (`view*`) | `GET /clinical/documents/:id` (A-08), `GET /clinical/consents/:id` (new) | | the frozen paper with the doctor's line; the photo for a paper one | | `clinical.notes.view` | B-02-09 |
| To the patient's app | `PUT /clinical/documents/:id/release` (A-11b) | | | | `clinical.release` | A-11b |
| «نصوص الموافقات» of the clinic (`texts*`) | `GET /clinical/consent-texts`; `PUT /clinical/consent-texts/:kind`; `POST …/:kind/archive` (new) | `commandId`, `expectVersion`, `title`, `parts[]`, `statement` | per kind: the clinic's text with `versions[]` (`by`, `at`, `signedCount`), Shifa's when it is live | 409 `stale`; 400 `missing_part` | read `clinical.notes.view`; write owner or dentist | B-02-09 |
| Shifa's six and their two reviews (`admin-texts`, `admin-review`) | `/platform/clinical-lists/consent_texts/…` (A-08) | a review gains `profession` (`dentist`, `lawyer`) | `reviews[]`; `live` needs both for the same version | 409 `reviewed_by_this_profession` | super admin | B-02-09 |

## Missing or weak in the API that exists, fixed there
- A-06: a service must have a price; a dental one picked from Shifa's list may wait for it (`price` null) and cannot be planned or charged meanwhile.
- A-06: one draft invoice per visit; now one per visit and currency (b 3). The unique index changes by expand and contract.
- A-06: an issued invoice can only be voided; it gains reductions (b 17), and every reader of `total` that means "owed" reads `due`.
- A-01: a session has no locked state; `with_patient` is one, held by the server.
- A-04: an appointment names no treatment; `planItemIds[]` never reaches reminders or the public pages.

## Rules the drawings settled
- An answer has three values. What was not answered stays offered until the last day («يفكّر فيه» at the clinic, «لم تقرر بعد» in the app).
- Several treatments for one place are one question with exclusive answers: one of them, or none. Clearing the answer clears them all.
- The app shows two sums, what is accepted and what is not decided yet, and never one of both: the second is not owed. No appointment stands in the app's plan; the appointments page has them.
- A refusal never looks like an acceptance: another colour and another sign.
- An answer and its signature belong together: changing an answer clears the signature.
- A discount on the total touches only what is not accepted yet.
- A signature shorter than a fifth of the box is none; leaving the page or losing the network clears it.
- What is kept with a treatment done without a valid consent says what happened: none, refused, withdrawn or old.
- An installment dated the 29th to the 31st falls on the last day of a shorter month.

## Not in the contract
Ready-made plans, payment in the app, a consent signed at home, an answer for one of several phones of a family.
