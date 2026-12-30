// Audit event names (PLT-47, A-01a criterion 14, A-01b criterion 12). The database only checks
// the dotted lower-case form; this list is what the application writes. Rows never carry
// phones, tokens, passwords, codes or cookies: actor, target and request id are ids only.

/** Super-admin actions, written by withPlatformAdmin() with a null tenant. */
export const PLATFORM_EVENTS = [
  'clinic.listed',
  'clinic.viewed',
  'clinic.created',
  'clinic.status_changed',
  'owner.link_issued',
  'owner.mfa_reset',
  'owner.sessions_ended',
  // A-01-11: a pending owner's phone corrected (OD-99)
  'owner.phone_changed',
  // A member's TOTP that no owner may reset (A-01b criterion 3): the person is the target
  // One that was refused says why; the clinic is the target when the phone is nobody's there
  'clinic.member_mfa_reset',
  'clinic.member_reset_refused',
  'platform.admin_created',
  // The seed command again, for a super admin who never set a password, and with --reset-existing
  // for one who is locked out (the password, TOTP and sessions gone)
  'platform.admin_link_issued',
  'platform.admin_reset',
  // A-02-02: entitlements, overrides and the type change (criterion 18)
  'entitlement.viewed',
  'entitlement.history_viewed',
  'entitlement.override_set',
  'entitlement.override_removed',
  'clinic.type_previewed',
  'clinic.type_changed',
  // A-02-03: feature flags (criterion 18)
  'flag.listed',
  'flag.changed',
  // A-02-04: a clinic's settings, locked and unlocked by the super admin (criteria 9, 18)
  'setting.viewed',
  'setting.locked',
  'setting.unlocked',
  // A-02-05: support access (criteria 11–14; ADR-0050). The reason stays on the grant row.
  'support.listed',
  'support.opened',
  'support.handoff_issued',
  'support.ended',
  // A-02-06: cities and areas (criteria 15, 18); names stay on the rows, never in audit data
  'city.listed',
  'city.created',
  'city.renamed',
  'city.archived',
  'city.restored',
  'area.created',
  'area.renamed',
  'area.archived',
  'area.restored',
  // A-02-07: announcements (criteria 16, 18; the body stays on the row) and a clinic's usage
  'announcement.listed',
  'announcement.created',
  'announcement.edited',
  'announcement.ended',
  'clinic.usage_viewed',
  // A-11a-02 (spec A-11a criteria 3 to 5, 7, 48 to 51): the queue of doctors' requests, a search
  // (never the name), one request opened (the user is the target), a paper opened (its id), each
  // decision (the paper kinds returned; the specialty key), papers deleted by the job (how many;
  // the actor is the nil id), a branch's place read or answered (the branch), and a clinic's public
  // address read or changed (the clinic; never the address or the reason)
  'verification.listed',
  'verification.searched',
  'verification.viewed',
  'verification.paper_opened',
  'verification.returned',
  'verification.approved',
  'verification.stopped',
  'verification.reopened',
  'verification.papers_deleted',
  'verification.licences_told',
  'place.viewed',
  'place.checked',
  'place.returned',
  'clinic.address_viewed',
  'clinic.address_changed',
  // A-07-04: the platform's clinical lists (spec A-07 criterion 60): the lists or a version read,
  // a version's review recorded, a version enabled and a list hidden for every clinic; the list
  // and version in the data, the reason and the reviewer on the rows
  'clinical_list.listed',
  'clinical_list.viewed',
  'clinical_list.reviewed',
  'clinical_list.enabled',
  'clinical_list.hidden',
  // A-09-02 (spec A-09 criteria 31, 46): a clinic's messaging health read, its sending stopped or
  // allowed; the platform's messaging page read, its number being linked or unlinked, all sending
  // stopped or allowed. The reason stays on the row; never a number
  'clinic.messaging_viewed',
  'clinic.messaging_stopped',
  'clinic.messaging_allowed',
  'platform.messaging_viewed',
  'platform.whatsapp_linking',
  'platform.whatsapp_unlinked',
  'platform.messaging_stopped',
  'platform.messaging_allowed',
  // A-10-02: voice packs (spec A-10, "Money, abuse and privacy"): the versions or a version's clips
  // read, an archive sent and made a pack, its machine check, a clip heard or marked, a version
  // published or returned to. The pack is the target; the clip's key, the verdict or the version in
  // the data, never the reviewer's name
  'voice_pack.listed',
  'voice_pack.viewed',
  'voice_pack.upload_started',
  'voice_pack.upload_continued',
  'voice_pack.uploaded',
  'voice_pack.check_started',
  'voice_pack.checked',
  'voice_pack.clip_played',
  'voice_pack.clip_marked',
  'voice_pack.published',
  'voice_pack.restored',
] as const;

/**
 * Support access events besides the platform actions (A-02-05): written in the clinic by shifa_app
 * (`support.request`, one per request of a support session; `support.ended` by an owner) or with a
 * null tenant (`support.expired`, `support.session_started`, by whichever path first sees it).
 */
export const SUPPORT_EVENTS = [
  'support.request',
  'support.ended',
  'support.expired',
  'support.session_started',
] as const;
export type PlatformEvent = (typeof PLATFORM_EVENTS)[number];

/** Identity events, written on the auth path (null tenant) or in a tenant. */
export const AUTH_EVENTS = [
  'auth.sign_in',
  'auth.sign_in_failed',
  'auth.locked',
  'auth.mfa_enrolled',
  'auth.mfa_passed',
  'auth.mfa_reset',
  'auth.password_reset',
  'auth.mfa_locked',
  'auth.recovery_code_used',
  'auth.link_used',
  'auth.session_ended',
  // A-01-09: change of password, its failures, renewal of recovery codes
  'auth.password_changed',
  'auth.password_change_failed',
  // A-12-04: the password or the code asked for again (the full export) was wrong
  'auth.proof_failed',
  'auth.recovery_codes_renewed',
  // A-01-11: TOTP moved to a new phone (OD-98)
  'auth.mfa_reenrolled',
  // A-09-02 (spec A-09 criterion 26): a phone's proof started, succeeded or failed (the purpose and
  // the failure's kind; the person when known); never a number or a code
  'auth.phone_proof_started',
  'auth.phone_verified',
  'auth.phone_proof_failed',
  // A-11a-04 (spec A-11a criterion 65): a patient's device opened an account (the account is the
  // target; whether it is new), gave a wrong birth year (how many times), said that the number is
  // theirs now (the account that lost it is the target), or signed out; never a number or a year
  'auth.patient_signed_in',
  'auth.patient_year_wrong',
  'auth.patient_new_holder',
  'auth.patient_signed_out',
  // A-11b-04 (spec A-11b criteria 2, 6, 11, 51, 74): a phone of the account ended from another; its
  // number moved, or lost to an account that proved it; the account found again by an identity
  // paper (what for; the member is the actor); its deletion asked for, taken back or done
  'auth.patient_device_ended',
  'auth.patient_phone_moved',
  'auth.patient_phone_lost',
  'auth.patient_identified',
  'auth.patient_deletion_asked',
  'auth.patient_restored',
  'auth.patient_erased',
  // ADR-0069: a reception confirmed the number of an account that is there; what was asked of it, a
  // sign-in or its deletion, waits a day or is refused at once (the account is the target; the
  // clinic and its claim; for its holder or for a new one)
  'auth.patient_sign_in_waits',
  'auth.patient_deletion_waits',
  // B-02-11: the phone itself proved the number for a session that a reception's word had opened: it
  // reaches the whole account from then on (the account is the target; the clinic of that word)
  'auth.patient_session_proven',
] as const;

/** Team, branch and switcher events, written inside a tenant. */
export const TENANT_EVENTS = [
  'member.added',
  'member.invitation_accepted',
  'member.invitation_declined',
  'member.roles_changed',
  'member.permissions_changed',
  'member.deactivated',
  'member.reactivated',
  'member.link_issued',
  'member.mfa_reset',
  'branch.created',
  'branch.renamed',
  'branch.archived',
  'clinic.switched',
  'clinic.settings_changed',
  // A-01-12: name and pending phone corrected (OD-103), branch restored (OD-105)
  'member.renamed',
  'member.phone_changed',
  'branch.restored',
  // A-02-06: a branch's city or area set, changed or cleared (ids only)
  'branch.place_changed',
  // A-03-02: charts (spec A-03 criterion 20); the chart id only, an edit's changed field keys
  'patient.created',
  'patient.edited',
  'patient.archived',
  'patient.restored',
  // A-03-04: registered anyway (the candidate chart ids), treating doctors changed (member ids)
  'patient.duplicate_registered',
  'patient.doctors_changed',
  // A-03-05: custom field definitions (criterion 20); the field id and key, an edit's changed keys
  'patient_field.created',
  'patient_field.edited',
  'patient_field.archived',
  'patient_field.restored',
  'patient_field.purged',
  // A-03-07: one per answer carrying a chart's summary (criterion 18); data: role keys, branch,
  // whether sensitive fields were included, and a support session's grant id
  'patient.chart_viewed',
  // A-03-08: on the kept chart; data: the merged chart's id and the field keys taken from it
  'patient.merged',
  // A-04-02 (spec A-04 criterion 20): rooms and appointment types (the row's id; data: keys,
  // ids and counts, never a name) and a branch's time zone (the zone keys before and after)
  'scheduling.room.created',
  'scheduling.room.edited',
  'scheduling.room.archived',
  'scheduling.room.restored',
  'scheduling.rooms.ordered',
  'scheduling.type.created',
  'scheduling.type.edited',
  'scheduling.type.archived',
  'scheduling.type.restored',
  'branch.time_zone_changed',
  // A-04-03 (criterion 20): a doctor's week saved or its scheduled change cancelled, a schedule
  // archived when its doctor leaves the branch; leave, extra shifts and closures (the schedule's
  // or exception's id; data: ids, dates, kinds and keys, never times, reasons typed or names)
  'schedule.changed',
  'schedule.archived',
  'schedule.exception_created',
  'schedule.exception_edited',
  'schedule.exception_removed',
  // A-04-04: a booking (overbooked flag, source, queue number; no name, phone or note)
  'appointment.created',
  // A-04-05: the lifecycle (data: the confirmation's channel, the cancellation's reason key, a
  // reschedule's previous start, queue numbers and changed ids; no name, phone or note)
  'appointment.rescheduled',
  'appointment.confirmed',
  'appointment.cancelled',
  // A-05-02 (spec A-05 criterion 30): arrival (ticket number, late minutes), the no-show (manual
  // or system) and its undo, and a reception device registered or bound (ids and keys only: no
  // name, phone, note or label)
  'queue.arrived',
  'queue.no_show',
  'queue.no_show_undone',
  'queue.device_registered',
  'queue.device_bound',
  // A-05-03 (criterion 30): «طارئ» (the reason key), a move by hand (`to`, the anchor's id), a
  // doctor's or the branch's queue settings saved (ids and keys), a walk-in (ids and numbers)
  'queue.emergency',
  'queue.moved',
  'queue.settings_changed',
  'queue.walk_in',
  // A-05-04 (criterion 30): a call into the room (the number, the room's id, the call's id) and a
  // recall, a visit done and reopened, the undo of «التالي», back to waiting, the delay set
  // (minutes or started, the reason key) or cleared, the doctor's room for a day (ids only)
  'queue.called',
  'queue.recalled',
  'queue.done',
  'queue.reopened',
  'queue.call_undone',
  'queue.back_to_waiting',
  'queue.delay',
  'queue.delay_cleared',
  'queue.room_set',
  // A-05-06 (criterion 30): a waiting-room screen added, changed (name or what it shows),
  // paired with its TV (the device kind) and revoked (the screen's id; never the name or a code)
  'queue.screen_added',
  'queue.screen_changed',
  'queue.screen_paired',
  'queue.screen_revoked',
  // A-10-03 (spec A-10 criteria 27, 41): the branch's voice document saved (the branch is the
  // target; its values, how many rooms' phrases and screens changed, and the first ten by id), its sound
  // muted (until when) and given back; never a room's or a screen's name
  'queue.voice_settings_changed',
  'queue.voice_muted',
  'queue.voice_unmuted',
  // A-05-07 (criterion 15): a ticket reprinted (the appointment's id and the ticket number;
  // never the token or its link)
  'queue.ticket_reprinted',
  // A-05-08 (criterion 21): a reception device downloaded its branch's today (the branch's id and
  // how many appointments and charts; never a name or phone)
  'queue.offline_snapshot',
  // A-05-08: a changes answer brought charts to a device (the branch's id, how many charts and
  // the device; never a name or phone)
  'queue.offline_changes',
  // A-05-09 (criteria 23–25, 30): one row per upload (the device, how many commands applied,
  // replayed, in conflict, rejected and remapped; never a name, number or id of a patient), and a
  // chart registered offline flagged as a probable duplicate of another (the two charts' ids)
  'queue.offline_synced',
  'patient.duplicate_flagged',
  // A-06-02 (spec A-06 criterion 33): the billing settings saved (the changed keys and short
  // values: currencies, units, limits; never a category label) and the base currency changed (the
  // two codes; the reason stays on billing_base_change)
  'billing.settings_changed',
  'billing.base_changed',
  // A-06-03 (criterion 33): a rate entered or a branch rate ended (the currency, the scope and
  // branch, whether split, a large change or an end; never a rate value, note or reason)
  'billing.rate_entered',
  // A-06-04a (criterion 33, settings changed): a service added (its currency, active, how many
  // branch prices and types) or changed (its currency and the kinds of change); never a name,
  // code or amount
  'billing.service_created',
  'billing.service_changed',
  // A-06-04b (criterion 33): an invoice issued (its currency, line count, whether discounted and
  // the discount reason code), voided (the reason code, whether a replacement was opened), a
  // discount above the limit given (the reason code, the scope) and a line's lab cost set or
  // cleared (the currency, set or cleared); never a name, line text, note or amount
  'billing.invoice_issued',
  'billing.invoice_voided',
  'billing.discount_above_limit',
  'billing.lab_cost_set',
  // A-06-05 (criterion 33): a cash session opened (its branch and currencies), closed by its count
  // (the result state and the currencies over the threshold), its difference approved and sent
  // back for a recount (the currencies over the threshold); never a name, note or amount
  'billing.session_opened',
  'billing.session_closed',
  'billing.close_approved',
  'billing.close_sent_back',
  // A-06-06 (criteria 8, 33): a payment took its own rate for a currency (the receipt is the
  // target; the currency, the reason code and the id of the rate it departed from; the values
  // stay on the receipt line); never a name or amount
  'billing.rate_override_applied',
  // A-06-07 (criterion 33): a refund given (the receipt is the target; the reason code, cash or
  // credit, the currencies and the invoice or receipt id it gave back from), an installment plan
  // written (the invoice is the target; how many installments, new or edited) and a doctor's
  // commission rule set (the member is the target; the lab mode, whether it starts in the past
  // month's day of joining); never a name, note or amount
  'billing.refund_issued',
  'billing.plan_changed',
  'billing.commission_rule_set',
  // A-12-02 (backlog A-06-06 security N6): the cashier chose which lines a payment covers, which
  // steers whose collections it counts in (the receipt is the target; the invoice line ids, the
  // first 20 of them, and how many); never a name or amount
  'billing.allocation_chosen',
  // Audit of the offline cash (spec A-06 criterion 28): a billing command of a device that saved
  // nothing (the command's id is the target; its type, outcome, code, device and the cash it named
  // per currency, so accounts learn of money recorded nowhere), and a receipt or invoice worked
  // out with a rate replaced meanwhile (it is the target; the rate ids, used and in force); never a
  // name, a patient's id or an invoice line's text
  'billing.offline_refused',
  'billing.rate_superseded',
  // A-07-02 (spec A-07 criterion 28): a clinical read, one per answer carrying a visit, a chart's
  // clinical page (A-07-05) or an attachment (A-07-09); the chart is the target; data: the visit
  // or attachment id, role keys, branch and a support session's grant id. Then a visit opened
  // (the visit is the target; chart and appointment ids), a note saved (section keys and their new
  // versions) and a visit moved by a chart merge (both charts' ids); never a text
  'clinical.visit_viewed',
  'clinical.chart_viewed',
  'clinical.attachment_opened',
  'clinical.visit_opened',
  'clinical.note_saved',
  'clinical.visit_moved',
  // A-07-03: a set of vitals recorded or corrected (the visit is the target; the set's id, version
  // and which vitals, never a value); a clinical setting changed (the clinic is the target; one
  // row per range or setting with its bounds before and after: the clinic's setup, no patient's)
  'clinical.vitals_recorded',
  'clinical.vitals_corrected',
  'clinical.settings_changed',
  // A-07-04: a diagnosis added to a visit, changed (which of its fields) or removed (the visit is
  // the target; the diagnosis row's id and version), and a chart's problem resolved (the problem
  // is the target; its chart's id) or moved by a chart merge (both charts' ids); never a code, a
  // name or a text
  'clinical.diagnosis_added',
  'clinical.diagnosis_changed',
  'clinical.diagnosis_removed',
  'clinical.problem_resolved',
  'clinical.problem_moved',
  // A-07-05: an item of the chart's history recorded (the statement «لا حساسية معروفة» too),
  // changed (which of its fields), ended, confirmed or moved by a chart merge (the item is the
  // target; its chart's id and version), and the history reviewed (the chart is the target);
  // never what an item says
  'clinical.history_added',
  'clinical.history_changed',
  'clinical.history_ended',
  'clinical.history_confirmed',
  'clinical.history_moved',
  'clinical.history_reviewed',
  // A-07-06: a service a doctor added to the visit or removed (the visit is the target; the
  // invoice, line and service ids and the quantity) and a follow-up booked from it (the
  // appointment's id); never a price or a name
  'clinical.service_added',
  'clinical.service_removed',
  'clinical.follow_up_booked',
  // A-07-07: a visit signed (the visit is the target; how many vitals sets, diagnoses and services
  // it locked), the chart's problem list gaining one of its diagnoses, or confirming one it had
  // (the problem is the target), an addendum written (the visit is the target; its id, reason
  // key and section key) and an empty draft deleted; never a text, a value or a name
  'clinical.visit_signed',
  'clinical.problem_added',
  'clinical.problem_confirmed',
  'clinical.addendum_added',
  'clinical.visit_discarded',
  // A-07-09: a file attached to the chart, corrected (its type, the paper's date and its visit
  // before and after), hidden (the reason code), restored, or moved by a chart merge (both charts'
  // ids); the attachment is the target; its chart's id; never the file's name or the typed note
  'clinical.attachment_added',
  'clinical.attachment_changed',
  'clinical.attachment_hidden',
  'clinical.attachment_restored',
  'clinical.attachment_moved',
  // A-08-02 (spec A-08 criterion 35): a clinic drug added, changed (which of its fields), archived
  // or restored (the drug is the target; its version); never its name
  'clinical.clinic_drug_added',
  'clinical.clinic_drug_changed',
  'clinical.clinic_drug_archived',
  'clinical.clinic_drug_restored',
  // A-08-02 (criterion 35): the clinic's branding and layouts saved (which fields, never their
  // words; the clinic is the target), a doctor's print profile saved, or one of its pictures
  // removed (the member is the target; the version, which fields or picture)
  'clinic.print_settings_changed',
  'clinical.print_profile_changed',
  'clinical.print_image_removed',
  // A-08-03 (criterion 35): a prescription's draft begun, saved (its version and how many lines) or
  // deleted, and a drug that meets a recorded allergy kept with a reason (the prescription is the
  // target; the line's and the history items' ids); a document issued (its kind, how it is signed,
  // its layout's version, whether the diagnosis
  // is printed, how many medications were ticked, the document it replaces), cancelled (the reason's key,
  // whether it is replaced, how many medications it ended), moved by a chart merge (both charts'
  // ids) (the document is the target) and opened (the chart is the target); A-08-04: printed (its
  // mark: original, copy or cancelled) and its printed paper recovered after it was cancelled.
  // Never a drug, a dose, a reason's words or a document's number
  'clinical.prescription_added',
  'clinical.prescription_saved',
  'clinical.prescription_discarded',
  'clinical.allergy_acknowledged',
  'clinical.document_issued',
  'clinical.document_cancelled',
  'clinical.document_moved',
  'clinical.document_opened',
  'clinical.document_printed',
  'clinical.document_recovered',
  // A-08-05 (criterion 35): a report's draft begun, saved (its version and how many fields),
  // deleted, or moved by a chart merge (the draft is the target; its kind, both charts' ids); a plan
  // bundle applied to a visit or undone (the visit is the target; the bundle's and the
  // application's ids, how many diagnoses and lines, whether advice and a follow-up). Never a
  // word of a report, an addressee or a bundle's name
  'clinical.report_added',
  'clinical.report_saved',
  'clinical.report_discarded',
  'clinical.report_moved',
  'clinical.bundle_applied',
  'clinical.bundle_undone',
  // A-11b-03 (spec A-11b criteria 21 to 24): what the patient sees of a paper, a file or a visit's
  // summary changed (the release is the target; its subject and that one's id, its state, by itself
  // or by the doctor, its version, and why when a cancelling or a hiding took it back); the owner's
  // settings of the patient app saved (which fields; the clinic is the target). Never a summary's words
  'clinical.release_changed',
  'clinic.patient_app_changed',
  // A-07-09: the photo of an expense's paper attached, or opened (the drawer movement is the
  // target; the session and file ids); never an amount or a note
  'billing.expense_photo_attached',
  'billing.expense_photo_opened',
  // A-11a-02: a doctor's paper uploaded (its id and kind) and a request sent (the user is the
  // target); the public page published or stopped, a doctor's price or hidden parts changed (the
  // member; ids and flags), a doctor's agreement, text or photo changed (flags only), a
  // schedule's online rules saved (which fields) and what a type asks to bring. Never a name, a
  // text, a licence number or an address
  'verification.paper_added',
  'verification.sent',
  'public_page.published',
  'public_page.stopped',
  'public_page.fee_changed',
  'public_page.parts_hidden',
  'public_page.doctor_agreed',
  'public_page.profile_changed',
  'booking.online_rules_changed',
  'booking.bring_changed',
  // B-01-02 (spec B-01a, Permissions): the dental chart read (the chart is the target; the visit it was
  // opened in, role keys, branch and a support session's grant id), and written in a visit (the
  // visit is the target; the chart, who for, the new version, and the ids of the commands and of
  // the records they touched); never a tooth, an item or a word
  'dental.chart_viewed',
  'dental.chart_written',
  // B-01-03: two charts that both had teeth were merged (the kept chart is the target; the other
  // chart, the merge, and how many visits of each)
  'dental.chart_merged',
  // B-02-02 (spec B-02a, Permissions): a dental plan made, its draft saved or dropped, taken over by
  // another dentist, offered, answered, stopped (whole or some treatments), and moved by a merge of
  // charts. The plan is the target; the chart, the branch, the version, the document, the ids and
  // numbers of its treatments; never a treatment, a tooth, a price or a word
  'dental.plan_created',
  'dental.plan_saved',
  'dental.plan_draft_discarded',
  'dental.plan_taken_over',
  'dental.plan_offered',
  'dental.plan_answered',
  'dental.plan_stopped',
  'dental.plan_moved',
  // B-02-07 (spec B-02b, Permissions): work recorded on no invoice («دون حساب»), or in another count
  // than was planned (the visit is the target); a plan agreed in installments, stopped with its
  // invoices reduced (the plan), and a row of «حسابات تحتاج مراجعة» ended (the row). Ids, codes, counts
  // and versions; never a treatment, a tooth, an amount or a reason
  'dental.work_free',
  'dental.work_recounted',
  'dental.plan_agreed',
  'dental.review_ended',
  // B-02-09 (spec B-02c, "Abuse and privacy"): a consent started, printed to be signed by hand, its
  // device handed to the patient and taken back, signed on the screen or on paper, refused, withdrawn,
  // cancelled, moved by a merge of charts (the consent is the target; the chart, its kind, version and
  // document); work recorded without a valid one, whether the dentist was told and went on (the visit
  // is the target; the ids of the work and the consent, and how it stood); a text of the clinic's own
  // written or archived (its kind and version). Never a text, a treatment, a tooth, a name or a reason
  'dental.consent_started',
  'dental.consent_printed',
  'dental.consent_handed_over',
  'dental.consent_returned',
  'dental.consent_signed',
  'dental.consent_refused',
  'dental.consent_withdrawn',
  'dental.consent_cancelled',
  'dental.consent_moved',
  'dental.consent_missing',
  'dental.consent_text_saved',
  'dental.consent_text_archived',
  // A-12-03 (spec A-12 criteria 17–19, 28, 42): a doctor's month approved (the statement is the target;
  // the member's id and the month), a payment to them made or undone (the payment is the target;
  // the member's id, the month, its source and currency, and of a reversal the payment it undoes),
  // and a report asked for as a file (the file is the target; its report, format, days and number
  // of rows) or opened; never a name, a note or an amount
  'commission.statement_approved',
  'commission.payout_made',
  'commission.payout_reversed',
  'reports.file_asked',
  'reports.file_opened',
  // A-12-04 (spec A-12 criterion 42): a full export asked for (the export is the target; whether files
  // and clinical content are in it, whether it began again), finished (its parts), a part of it
  // downloaded (its number, once), and deleted (why: by an owner, its time over, the role lost)
  'clinic.export_started',
  'clinic.export_finished',
  'clinic.export_downloaded',
  'clinic.export_deleted',
  // A-09-02 (spec A-09 criteria 13, 14, 19, 48): the clinic's WhatsApp being linked (the accepted
  // risk version, whether another number replaces the linked one), linked, stopped before a scan,
  // unlinked, paused by a warning (its kind), resumed by an owner and tried; never a number
  'whatsapp.linking_started',
  'whatsapp.linking_stopped',
  'whatsapp.linked',
  'whatsapp.unlinked',
  'whatsapp.paused',
  'whatsapp.resumed',
  'whatsapp.tested',
  // A-09-03 (spec A-09 criteria 5, 6, 8, 39): an event switched on or off (its key), its
  // wordings saved or the original ones brought back (the clinic is the target; the event's key and
  // how many wordings, never a text); a plan's reminders turned on or off
  // (the invoice is the target); the follow-up a doctor means, picked or removed (the visit is the
  // target; the interval's key, never a date)
  'messaging.event_switched',
  'messaging.wordings_saved',
  'messaging.wordings_restored',
  'billing.plan_reminders_changed',
  'clinical.follow_up_planned',
  // A-09-02 (criterion 28): a claim shown at reception opened (one row per chart on its phone, the
  // chart is the target) and the phone verified (the claim is the target; how many charts)
  'patient.phone_claim_viewed',
  'patient.phone_verified',
  // A-09-04 (criteria 37, 39): a member had an appointment's message sent again (the appointment is
  // the target) or a follow-up reminded (the visit is); the event's key and the message's id
  'messaging.sent_again',
  'messaging.follow_up_reminded',
  // A-11a-04 (spec A-11a criteria 20, 22, 26, 37, 40): a request accepted or declined (its reason
  // key) and a move asked for (the appointment is the target); a chart made online compared, joined
  // to another or kept, and online booking stopped or allowed for a chart (the chart is)
  'appointment.request_accepted',
  'appointment.request_declined',
  'appointment.move_requested',
  'patient.online_joined',
  'patient.online_kept',
  'patient.online_stopped',
  'patient.online_allowed',
  // A-11b-04 (spec A-11b criteria 7 to 12, 24, 27, 65 to 67, 71, 74; the chart is the target): an
  // account linked to it (the link's id, how, and whether the file opened), three tries to link that
  // did not agree, a link moved to another chart, its file opened, closed or its consent recorded, a
  // link ended (by whom, a reason's key); the card of its links read; an identity paper compared
  // (the claim is the target; whether it agreed); a paper read or opened by the account; the
  // answers about a person's health shown to the clinic or no longer, and read by another account
  // the adult agreed to; an arrival the patient recorded, and taken back (the appointment is)
  'patient.app_link_opened',
  'patient.app_link_failed',
  'patient.app_link_moved',
  'patient.app_link_access',
  'patient.app_link_ended',
  'patient.app_links_viewed',
  'patient.identity_compared',
  'patient.paper_read',
  'patient.paper_opened',
  'patient.health_shared',
  'patient.health_stopped',
  'patient.health_read',
  'appointment.self_arrived',
  'appointment.arrival_undone',
] as const;

/** The reads a chart's read log lists (A-03 criterion 19; A-07 criterion 28). */
export const CHART_READ_EVENTS = [
  'patient.chart_viewed',
  'clinical.visit_viewed',
  'clinical.chart_viewed',
  'clinical.attachment_opened',
  'clinical.document_opened',
  'dental.chart_viewed',
] as const;

export type AuditEventName =
  | PlatformEvent
  | (typeof AUTH_EVENTS)[number]
  | (typeof TENANT_EVENTS)[number]
  | (typeof SUPPORT_EVENTS)[number];

/** A request id as the API issues it; anything else is refused before it reaches a row. */
export const REQUEST_ID = /^[A-Za-z0-9._:-]{1,64}$/;
