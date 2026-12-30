// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'error_body.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ErrorBody _$ErrorBodyFromJson(Map<String, dynamic> json) => ErrorBody(
  message: json['message'] as String,
  code: $enumDecode(_$ErrorCodeEnumMap, json['code']),
  firstPostingAt: json['firstPostingAt'] == null
      ? null
      : DateTime.parse(json['firstPostingAt'] as String),
  bookingLimit: json['bookingLimit'] == null
      ? null
      : BookingLimit.fromJson(json['bookingLimit'] as Map<String, dynamic>),
  call: json['call'] == null
      ? null
      : QueueCall.fromJson(json['call'] as Map<String, dynamic>),
  candidates: (json['candidates'] as List<dynamic>?)
      ?.map((e) => DuplicateCandidate.fromJson(e as Map<String, dynamic>))
      .toList(),
  cap: json['cap'] == null
      ? null
      : RefundCap.fromJson(json['cap'] as Map<String, dynamic>),
  card: json['card'] == null
      ? null
      : QueueCard.fromJson(json['card'] as Map<String, dynamic>),
  changePct: json['changePct'] as String?,
  changedFields: (json['changedFields'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  clinicPhone: json['clinicPhone'] as String?,
  answerHandled: json['answerHandled'] == null
      ? null
      : AnswerHandled.fromJson(json['answerHandled'] as Map<String, dynamic>),
  confirmPct: json['confirmPct'] as String?,
  conflicts: (json['conflicts'] as List<dynamic>?)
      ?.map((e) => VisitConflict.fromJson(e as Map<String, dynamic>))
      .toList(),
  consentNumber: json['consentNumber'] as DocumentNumber?,
  consentOffers: (json['consentOffers'] as List<dynamic>?)
      ?.map((e) => $enumDecode(_$ConsentOfferEnumMap, e))
      .toList(),
  currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
  dailyLimit: (json['dailyLimit'] as num?)?.toInt(),
  decided: json['decided'] == null
      ? null
      : AlreadyDecided.fromJson(json['decided'] as Map<String, dynamic>),
  details: (json['details'] as List<dynamic>?)
      ?.map((e) => ValidationIssue.fromJson(e as Map<String, dynamic>))
      .toList(),
  difference: json['difference'] == null
      ? null
      : Money.fromJson(json['difference'] as Map<String, dynamic>),
  documentId: json['documentId'] as String?,
  drafts: (json['drafts'] as List<dynamic>?)
      ?.map((e) => PrescriptionDraft.fromJson(e as Map<String, dynamic>))
      .toList(),
  drug: json['drug'] == null
      ? null
      : ExistingDrug.fromJson(json['drug'] as Map<String, dynamic>),
  existingName: json['existingName'] as String?,
  fieldKeys: (json['fieldKeys'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  fields: (json['fields'] as List<dynamic>?)
      ?.map((e) => VitalOutsideLimits.fromJson(e as Map<String, dynamic>))
      .toList(),
  accessReason: $enumDecodeNullable(
    _$AccessReasonEnumMap,
    json['accessReason'],
  ),
  held: (json['held'] as List<dynamic>?)
      ?.map((e) => HeldRecord.fromJson(e as Map<String, dynamic>))
      .toList(),
  holds: json['holds'] == null
      ? null
      : Money.fromJson(json['holds'] as Map<String, dynamic>),
  invoice: json['invoice'] == null
      ? null
      : Invoice.fromJson(json['invoice'] as Map<String, dynamic>),
  invoiceId: json['invoiceId'] as String?,
  itemIds: (json['itemIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  limit: (json['limit'] as num?)?.toInt(),
  limitPct: json['limitPct'] as String?,
  limitReached: json['limitReached'] == null
      ? null
      : LimitReached.fromJson(json['limitReached'] as Map<String, dynamic>),
  lineAllergies: (json['lineAllergies'] as List<dynamic>?)
      ?.map((e) => UnacknowledgedLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  lineIds: (json['lineIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  lockReason: $enumDecodeNullable(
    _$CurrencyLockReasonEnumMap,
    json['lockReason'],
  ),
  maxBytes: (json['maxBytes'] as num?)?.toInt(),
  maxPct: json['maxPct'] as String?,
  attemptsLeft: (json['attemptsLeft'] as num?)?.toInt(),
  missing: (json['missing'] as num?)?.toInt(),
  month: json['month'] as StatementMonth?,
  nearest: (json['nearest'] as List<dynamic>?)
      ?.map((e) => NextFree.fromJson(e as Map<String, dynamic>))
      .toList(),
  nextAllowedAt: json['nextAllowedAt'] == null
      ? null
      : DateTime.parse(json['nextAllowedAt'] as String),
  offset: (json['offset'] as num?)?.toInt(),
  opensAt: json['opensAt'] == null
      ? null
      : DateTime.parse(json['opensAt'] as String),
  pageChecks: (json['pageChecks'] as List<dynamic>?)
      ?.map((e) => PublicPageCheck.fromJson(e as Map<String, dynamic>))
      .toList(),
  paid: json['paid'] == null
      ? null
      : Money.fromJson(json['paid'] as Map<String, dynamic>),
  payoutPreview: json['payoutPreview'] == null
      ? null
      : PayoutPreview.fromJson(json['payoutPreview'] as Map<String, dynamic>),
  place: $enumDecodeNullable(_$PlaceKindEnumMap, json['place']),
  planCopy: json['planCopy'] == null
      ? null
      : PlanCopy.fromJson(json['planCopy'] as Map<String, dynamic>),
  voice: json['voice'] == null
      ? null
      : VoiceSettings.fromJson(json['voice'] as Map<String, dynamic>),
  prescription: json['prescription'] == null
      ? null
      : Prescription.fromJson(json['prescription'] as Map<String, dynamic>),
  previous: json['previous'] as String?,
  printSettings: json['printSettings'] == null
      ? null
      : PrintSettings.fromJson(json['printSettings'] as Map<String, dynamic>),
  rates: json['rates'] == null
      ? null
      : RatesNow.fromJson(json['rates'] as Map<String, dynamic>),
  readyKey: json['readyKey'] as String?,
  reason: $enumDecodeNullable(_$SessionEndReasonEnumMap, json['reason']),
  recordIds: (json['recordIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  replyHandled: json['replyHandled'] == null
      ? null
      : ReplyHandled.fromJson(json['replyHandled'] as Map<String, dynamic>),
  reportDraft: json['reportDraft'] == null
      ? null
      : ReportDraft.fromJson(json['reportDraft'] as Map<String, dynamic>),
  requestHandled: json['requestHandled'] == null
      ? null
      : RequestHandled.fromJson(json['requestHandled'] as Map<String, dynamic>),
  reviewEnded: json['reviewEnded'] == null
      ? null
      : ReviewEnded.fromJson(json['reviewEnded'] as Map<String, dynamic>),
  rows: (json['rows'] as num?)?.toInt(),
  savedSections: (json['savedSections'] as List<dynamic>?)
      ?.map((e) => VisitSection.fromJson(e as Map<String, dynamic>))
      .toList(),
  serviceCode: json['serviceCode'] as String?,
  serviceId: json['serviceId'] as String?,
  serviceIds: (json['serviceIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  sessionId: json['sessionId'] as String?,
  sessionIds: (json['sessionIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  shiftOverlap: json['shiftOverlap'] == null
      ? null
      : ShiftOverlap.fromJson(json['shiftOverlap'] as Map<String, dynamic>),
  stale: json['stale'] == null
      ? null
      : StaleChange.fromJson(json['stale'] as Map<String, dynamic>),
  state: $enumDecodeNullable(_$InvoiceStateEnumMap, json['state']),
  statement: json['statement'] == null
      ? null
      : Statement.fromJson(json['statement'] as Map<String, dynamic>),
  status: $enumDecodeNullable(_$AppointmentStatusEnumMap, json['status']),
  supportEnded: json['supportEnded'] == null
      ? null
      : SupportEnded.fromJson(json['supportEnded'] as Map<String, dynamic>),
  taken: json['taken'] == null
      ? null
      : TaskTaken.fromJson(json['taken'] as Map<String, dynamic>),
  until: json['until'] == null ? null : DateTime.parse(json['until'] as String),
  visitIds: (json['visitIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  plans: (json['plans'] as List<dynamic>?)
      ?.map((e) => CurrencyPlan.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ErrorBodyToJson(ErrorBody instance) => <String, dynamic>{
  'accessReason': ?instance.accessReason,
  'answerHandled': ?instance.answerHandled,
  'attemptsLeft': ?instance.attemptsLeft,
  'bookingLimit': ?instance.bookingLimit,
  'call': ?instance.call,
  'candidates': ?instance.candidates,
  'cap': ?instance.cap,
  'card': ?instance.card,
  'changePct': ?instance.changePct,
  'changedFields': ?instance.changedFields,
  'clinicPhone': ?instance.clinicPhone,
  'code': instance.code,
  'confirmPct': ?instance.confirmPct,
  'conflicts': ?instance.conflicts,
  'consentNumber': ?instance.consentNumber,
  'consentOffers': ?instance.consentOffers,
  'currency': ?instance.currency,
  'dailyLimit': ?instance.dailyLimit,
  'decided': ?instance.decided,
  'details': ?instance.details,
  'difference': ?instance.difference,
  'documentId': ?instance.documentId,
  'drafts': ?instance.drafts,
  'drug': ?instance.drug,
  'existingName': ?instance.existingName,
  'fieldKeys': ?instance.fieldKeys,
  'fields': ?instance.fields,
  'firstPostingAt': ?instance.firstPostingAt?.toIso8601String(),
  'held': ?instance.held,
  'holds': ?instance.holds,
  'invoice': ?instance.invoice,
  'invoiceId': ?instance.invoiceId,
  'itemIds': ?instance.itemIds,
  'limit': ?instance.limit,
  'limitPct': ?instance.limitPct,
  'limitReached': ?instance.limitReached,
  'lineAllergies': ?instance.lineAllergies,
  'lineIds': ?instance.lineIds,
  'lockReason': ?instance.lockReason,
  'maxBytes': ?instance.maxBytes,
  'maxPct': ?instance.maxPct,
  'message': instance.message,
  'missing': ?instance.missing,
  'month': ?instance.month,
  'nearest': ?instance.nearest,
  'nextAllowedAt': ?instance.nextAllowedAt?.toIso8601String(),
  'offset': ?instance.offset,
  'opensAt': ?instance.opensAt?.toIso8601String(),
  'pageChecks': ?instance.pageChecks,
  'paid': ?instance.paid,
  'payoutPreview': ?instance.payoutPreview,
  'place': ?instance.place,
  'planCopy': ?instance.planCopy,
  'plans': ?instance.plans,
  'prescription': ?instance.prescription,
  'previous': ?instance.previous,
  'printSettings': ?instance.printSettings,
  'rates': ?instance.rates,
  'readyKey': ?instance.readyKey,
  'reason': ?instance.reason,
  'recordIds': ?instance.recordIds,
  'replyHandled': ?instance.replyHandled,
  'reportDraft': ?instance.reportDraft,
  'requestHandled': ?instance.requestHandled,
  'reviewEnded': ?instance.reviewEnded,
  'rows': ?instance.rows,
  'savedSections': ?instance.savedSections,
  'serviceCode': ?instance.serviceCode,
  'serviceId': ?instance.serviceId,
  'serviceIds': ?instance.serviceIds,
  'sessionId': ?instance.sessionId,
  'sessionIds': ?instance.sessionIds,
  'shiftOverlap': ?instance.shiftOverlap,
  'stale': ?instance.stale,
  'state': ?instance.state,
  'statement': ?instance.statement,
  'status': ?instance.status,
  'supportEnded': ?instance.supportEnded,
  'taken': ?instance.taken,
  'until': ?instance.until?.toIso8601String(),
  'visitIds': ?instance.visitIds,
  'voice': ?instance.voice,
};

const _$ErrorCodeEnumMap = {
  ErrorCode.badRequest: 'bad_request',
  ErrorCode.validationFailed: 'validation_failed',
  ErrorCode.unauthorized: 'unauthorized',
  ErrorCode.forbidden: 'forbidden',
  ErrorCode.notFound: 'not_found',
  ErrorCode.methodNotAllowed: 'method_not_allowed',
  ErrorCode.notAcceptable: 'not_acceptable',
  ErrorCode.requestTimeout: 'request_timeout',
  ErrorCode.conflict: 'conflict',
  ErrorCode.payloadTooLarge: 'payload_too_large',
  ErrorCode.uriTooLong: 'uri_too_long',
  ErrorCode.unsupportedMediaType: 'unsupported_media_type',
  ErrorCode.unprocessableEntity: 'unprocessable_entity',
  ErrorCode.tooManyRequests: 'too_many_requests',
  ErrorCode.internalError: 'internal_error',
  ErrorCode.serviceUnavailable: 'service_unavailable',
  ErrorCode.invalidCredentials: 'invalid_credentials',
  ErrorCode.phoneLocked: 'phone_locked',
  ErrorCode.ipBlocked: 'ip_blocked',
  ErrorCode.sessionExpired: 'session_expired',
  ErrorCode.linkInvalid: 'link_invalid',
  ErrorCode.passwordTooShort: 'password_too_short',
  ErrorCode.passwordCommon: 'password_common',
  ErrorCode.passwordContainsPhone: 'password_contains_phone',
  ErrorCode.mfaEnrolmentRequired: 'mfa_enrolment_required',
  ErrorCode.mfaChallengeRequired: 'mfa_challenge_required',
  ErrorCode.mfaLocked: 'mfa_locked',
  ErrorCode.invalidCode: 'invalid_code',
  ErrorCode.clockSkew: 'clock_skew',
  ErrorCode.ownerSetupPending: 'owner_setup_pending',
  ErrorCode.lastOwner: 'last_owner',
  ErrorCode.phoneInTeam: 'phone_in_team',
  ErrorCode.accountShared: 'account_shared',
  ErrorCode.permissionNotSensitive: 'permission_not_sensitive',
  ErrorCode.lastBranch: 'last_branch',
  ErrorCode.branchArchived: 'branch_archived',
  ErrorCode.clinicSuspended: 'clinic_suspended',
  ErrorCode.noClinic: 'no_clinic',
  ErrorCode.branchNotHeld: 'branch_not_held',
  ErrorCode.passwordUnchanged: 'password_unchanged',
  ErrorCode.branchRequired: 'branch_required',
  ErrorCode.ownerMfaPlatform: 'owner_mfa_platform',
  ErrorCode.mfaAlreadyEnrolled: 'mfa_already_enrolled',
  ErrorCode.mfaNotStarted: 'mfa_not_started',
  ErrorCode.mfaNotOwed: 'mfa_not_owed',
  ErrorCode.mfaNotEnrolled: 'mfa_not_enrolled',
  ErrorCode.ownerRoleProtected: 'owner_role_protected',
  ErrorCode.ownerLinkPlatform: 'owner_link_platform',
  ErrorCode.ownerAccountExists: 'owner_account_exists',
  ErrorCode.memberDeactivated: 'member_deactivated',
  ErrorCode.memberNotDeactivated: 'member_not_deactivated',
  ErrorCode.memberAccountExists: 'member_account_exists',
  ErrorCode.selfAction: 'self_action',
  ErrorCode.invitationOtherPhone: 'invitation_other_phone',
  ErrorCode.branchNotArchived: 'branch_not_archived',
  ErrorCode.limitReached: 'limit_reached',
  ErrorCode.featureUnavailable: 'feature_unavailable',
  ErrorCode.settingLocked: 'setting_locked',
  ErrorCode.settingNotLockable: 'setting_not_lockable',
  ErrorCode.supportActive: 'support_active',
  ErrorCode.supportEnded: 'support_ended',
  ErrorCode.supportReadOnly: 'support_read_only',
  ErrorCode.placeNameTaken: 'place_name_taken',
  ErrorCode.placeArchived: 'place_archived',
  ErrorCode.placeNotArchived: 'place_not_archived',
  ErrorCode.announcementLink: 'announcement_link',
  ErrorCode.announcementEnded: 'announcement_ended',
  ErrorCode.previousFileNumberTaken: 'previous_file_number_taken',
  ErrorCode.patientIdTaken: 'patient_id_taken',
  ErrorCode.patientArchived: 'patient_archived',
  ErrorCode.patientNotArchived: 'patient_not_archived',
  ErrorCode.patientMerged: 'patient_merged',
  ErrorCode.stale: 'stale',
  ErrorCode.rateLimited: 'rate_limited',
  ErrorCode.possibleDuplicate: 'possible_duplicate',
  ErrorCode.doctorNotMember: 'doctor_not_member',
  ErrorCode.searchableLimit: 'searchable_limit',
  ErrorCode.typeFixed: 'type_fixed',
  ErrorCode.fieldNotEditable: 'field_not_editable',
  ErrorCode.patientNotActive: 'patient_not_active',
  ErrorCode.nameTaken: 'name_taken',
  ErrorCode.typesExist: 'types_exist',
  ErrorCode.alreadyArchived: 'already_archived',
  ErrorCode.notArchived: 'not_archived',
  ErrorCode.orderChanged: 'order_changed',
  ErrorCode.shiftOverlap: 'shift_overlap',
  ErrorCode.exceptionOverlap: 'exception_overlap',
  ErrorCode.exceptionPast: 'exception_past',
  ErrorCode.slotTaken: 'slot_taken',
  ErrorCode.outsideHours: 'outside_hours',
  ErrorCode.shiftFull: 'shift_full',
  ErrorCode.overbookLimit: 'overbook_limit',
  ErrorCode.appointmentIdTaken: 'appointment_id_taken',
  ErrorCode.appointmentCancelled: 'appointment_cancelled',
  ErrorCode.appointmentPast: 'appointment_past',
  ErrorCode.invalidTransition: 'invalid_transition',
  ErrorCode.notToday: 'not_today',
  ErrorCode.outsideArrivalWindow: 'outside_arrival_window',
  ErrorCode.visitWritten: 'visit_written',
  ErrorCode.deviceMismatch: 'device_mismatch',
  ErrorCode.deviceRequired: 'device_required',
  ErrorCode.labelTaken: 'label_taken',
  ErrorCode.commandIdTaken: 'command_id_taken',
  ErrorCode.noShiftNow: 'no_shift_now',
  ErrorCode.alreadyCalled: 'already_called',
  ErrorCode.nobodyWaiting: 'nobody_waiting',
  ErrorCode.nobodyInRoom: 'nobody_in_room',
  ErrorCode.occurrenceNotLive: 'occurrence_not_live',
  ErrorCode.undoExpired: 'undo_expired',
  ErrorCode.recallTooSoon: 'recall_too_soon',
  ErrorCode.eventLocked: 'event_locked',
  ErrorCode.taken: 'taken',
  ErrorCode.taskClosed: 'task_closed',
  ErrorCode.replyHandled: 'reply_handled',
  ErrorCode.alreadyWaiting: 'already_waiting',
  ErrorCode.alreadySent: 'already_sent',
  ErrorCode.notTrueNow: 'not_true_now',
  ErrorCode.riskChanged: 'risk_changed',
  ErrorCode.alreadyLinked: 'already_linked',
  ErrorCode.notLinked: 'not_linked',
  ErrorCode.stoppedByPlatform: 'stopped_by_platform',
  ErrorCode.gatewayDown: 'gateway_down',
  ErrorCode.scanExpired: 'scan_expired',
  ErrorCode.stillPaused: 'still_paused',
  ErrorCode.verificationDown: 'verification_down',
  ErrorCode.proofExpired: 'proof_expired',
  ErrorCode.codeUnknown: 'code_unknown',
  ErrorCode.claimUsed: 'claim_used',
  ErrorCode.phoneUnverified: 'phone_unverified',
  ErrorCode.invitationExpired: 'invitation_expired',
  ErrorCode.realtimeUnavailable: 'realtime_unavailable',
  ErrorCode.codeInvalid: 'code_invalid',
  ErrorCode.codeExpired: 'code_expired',
  ErrorCode.codeLocked: 'code_locked',
  ErrorCode.screenRevoked: 'screen_revoked',
  ErrorCode.screenOffline: 'screen_offline',
  ErrorCode.notWaiting: 'not_waiting',
  ErrorCode.expired: 'expired',
  ErrorCode.notSynced: 'not_synced',
  ErrorCode.cursorTooOld: 'cursor_too_old',
  ErrorCode.batchTooLarge: 'batch_too_large',
  ErrorCode.baseLocked: 'base_locked',
  ErrorCode.largeChange: 'large_change',
  ErrorCode.noBranchOverride: 'no_branch_override',
  ErrorCode.codeTaken: 'code_taken',
  ErrorCode.notDraft: 'not_draft',
  ErrorCode.currencyLocked: 'currency_locked',
  ErrorCode.noRateToday: 'no_rate_today',
  ErrorCode.discountAboveLimit: 'discount_above_limit',
  ErrorCode.emptyInvoice: 'empty_invoice',
  ErrorCode.hasPayments: 'has_payments',
  ErrorCode.ownLine: 'own_line',
  ErrorCode.voided: 'voided',
  ErrorCode.sessionAlreadyOpen: 'session_already_open',
  ErrorCode.previousNotClosed: 'previous_not_closed',
  ErrorCode.sessionNotOpen: 'session_not_open',
  ErrorCode.exceedsDrawer: 'exceeds_drawer',
  ErrorCode.alreadyCounted: 'already_counted',
  ErrorCode.ownSession: 'own_session',
  ErrorCode.notAwaiting: 'not_awaiting',
  ErrorCode.notClosed: 'not_closed',
  ErrorCode.notNotClosed: 'not_not_closed',
  ErrorCode.currencyInOpenSession: 'currency_in_open_session',
  ErrorCode.noOpenSession: 'no_open_session',
  ErrorCode.sessionAwaitingApproval: 'session_awaiting_approval',
  ErrorCode.sessionPastDay: 'session_past_day',
  ErrorCode.invoiceNotPayable: 'invoice_not_payable',
  ErrorCode.overpaidChoose: 'overpaid_choose',
  ErrorCode.ratesChanged: 'rates_changed',
  ErrorCode.refundExceedsPaid: 'refund_exceeds_paid',
  ErrorCode.notIssued: 'not_issued',
  ErrorCode.paidInstallmentLocked: 'paid_installment_locked',
  ErrorCode.noCredit: 'no_credit',
  ErrorCode.staleVisit: 'stale_visit',
  ErrorCode.visitSigned: 'visit_signed',
  ErrorCode.vitalImplausible: 'vital_implausible',
  ErrorCode.duplicateDiagnosis: 'duplicate_diagnosis',
  ErrorCode.diagnosisLimit: 'diagnosis_limit',
  ErrorCode.listHidden: 'list_hidden',
  ErrorCode.favouriteLimit: 'favourite_limit',
  ErrorCode.alreadyReviewed: 'already_reviewed',
  ErrorCode.notReviewed: 'not_reviewed',
  ErrorCode.duplicateAgent: 'duplicate_agent',
  ErrorCode.allergiesRecorded: 'allergies_recorded',
  ErrorCode.notSelfReported: 'not_self_reported',
  ErrorCode.noPrevious: 'no_previous',
  ErrorCode.invoiceNotDraft: 'invoice_not_draft',
  ErrorCode.invoiceFull: 'invoice_full',
  ErrorCode.discountExceeds: 'discount_exceeds',
  ErrorCode.duplicatePhrase: 'duplicate_phrase',
  ErrorCode.phraseLimit: 'phrase_limit',
  ErrorCode.gone: 'gone',
  ErrorCode.visitNotSigned: 'visit_not_signed',
  ErrorCode.notEmpty: 'not_empty',
  ErrorCode.fileTooLarge: 'file_too_large',
  ErrorCode.unsupportedType: 'unsupported_type',
  ErrorCode.checksumMismatch: 'checksum_mismatch',
  ErrorCode.offsetMismatch: 'offset_mismatch',
  ErrorCode.uploadExpired: 'upload_expired',
  ErrorCode.attachmentsDailyLimit: 'attachments_daily_limit',
  ErrorCode.uploadRateLimited: 'upload_rate_limited',
  ErrorCode.fileNotFound: 'file_not_found',
  ErrorCode.notExpense: 'not_expense',
  ErrorCode.sessionClosed: 'session_closed',
  ErrorCode.duplicateDrug: 'duplicate_drug',
  ErrorCode.needsDrugList: 'needs_drug_list',
  ErrorCode.fileUnreadable: 'file_unreadable',
  ErrorCode.documentIssued: 'document_issued',
  ErrorCode.allergyUnacknowledged: 'allergy_unacknowledged',
  ErrorCode.draftPrescription: 'draft_prescription',
  ErrorCode.alreadyCancelled: 'already_cancelled',
  ErrorCode.copyPending: 'copy_pending',
  ErrorCode.notCancelled: 'not_cancelled',
  ErrorCode.bundleChanged: 'bundle_changed',
  ErrorCode.changedSince: 'changed_since',
  ErrorCode.notSigned: 'not_signed',
  ErrorCode.fileHidden: 'file_hidden',
  ErrorCode.teethUnsettled: 'teeth_unsettled',
  ErrorCode.notReady: 'not_ready',
  ErrorCode.addressTaken: 'address_taken',
  ErrorCode.addressFixed: 'address_fixed',
  ErrorCode.notPublished: 'not_published',
  ErrorCode.onlineOff: 'online_off',
  ErrorCode.stopped: 'stopped',
  ErrorCode.inReview: 'in_review',
  ErrorCode.alreadyDecided: 'already_decided',
  ErrorCode.notAPack: 'not_a_pack',
  ErrorCode.versionTaken: 'version_taken',
  ErrorCode.notPlayed: 'not_played',
  ErrorCode.notRestorable: 'not_restorable',
  ErrorCode.noPack: 'no_pack',
  ErrorCode.installmentPaid: 'installment_paid',
  ErrorCode.reportTimeout: 'report_timeout',
  ErrorCode.tooManyRows: 'too_many_rows',
  ErrorCode.pdfUnavailable: 'pdf_unavailable',
  ErrorCode.storageUnavailable: 'storage_unavailable',
  ErrorCode.totalChanged: 'total_changed',
  ErrorCode.monthOpen: 'month_open',
  ErrorCode.earlierMonthOpen: 'earlier_month_open',
  ErrorCode.noRule: 'no_rule',
  ErrorCode.alreadyApproved: 'already_approved',
  ErrorCode.notApproved: 'not_approved',
  ErrorCode.drawerShort: 'drawer_short',
  ErrorCode.aboveRemaining: 'above_remaining',
  ErrorCode.rateChanged: 'rate_changed',
  ErrorCode.ownStatement: 'own_statement',
  ErrorCode.alreadyReversed: 'already_reversed',
  ErrorCode.voiceOff: 'voice_off',
  ErrorCode.muted: 'muted',
  ErrorCode.mfaRequired: 'mfa_required',
  ErrorCode.exportRunning: 'export_running',
  ErrorCode.exportToday: 'export_today',
  ErrorCode.exportNotReady: 'export_not_ready',
  ErrorCode.notStopped: 'not_stopped',
  ErrorCode.notStarter: 'not_starter',
  ErrorCode.deleted: 'deleted',
  ErrorCode.queueFull: 'queue_full',
  ErrorCode.busy: 'busy',
  ErrorCode.holdEnded: 'hold_ended',
  ErrorCode.privacyChanged: 'privacy_changed',
  ErrorCode.yearWrong: 'year_wrong',
  ErrorCode.tooLate: 'too_late',
  ErrorCode.movesUsed: 'moves_used',
  ErrorCode.moveWaiting: 'move_waiting',
  ErrorCode.overlapsOwn: 'overlaps_own',
  ErrorCode.notMovable: 'not_movable',
  ErrorCode.callClinic: 'call_clinic',
  ErrorCode.requestHandled: 'request_handled',
  ErrorCode.requestExpired: 'request_expired',
  ErrorCode.originalClosed: 'original_closed',
  ErrorCode.hasVisit: 'has_visit',
  ErrorCode.recordHeld: 'record_held',
  ErrorCode.recordChanged: 'record_changed',
  ErrorCode.recordEnded: 'record_ended',
  ErrorCode.serviceOff: 'service_off',
  ErrorCode.discountLimit: 'discount_limit',
  ErrorCode.offerChanged: 'offer_changed',
  ErrorCode.offerExpired: 'offer_expired',
  ErrorCode.planStopped: 'plan_stopped',
  ErrorCode.itemDone: 'item_done',
  ErrorCode.currencyOff: 'currency_off',
  ErrorCode.notOffered: 'not_offered',
  ErrorCode.newerNotSent: 'newer_not_sent',
  ErrorCode.otherAdult: 'other_adult',
  ErrorCode.guardianNeeded: 'guardian_needed',
  ErrorCode.lockNeeded: 'lock_needed',
  ErrorCode.itemNotAccepted: 'item_not_accepted',
  ErrorCode.itemBooked: 'item_booked',
  ErrorCode.alreadyHandled: 'already_handled',
  ErrorCode.itemCharged: 'item_charged',
  ErrorCode.lineOfPlan: 'line_of_plan',
  ErrorCode.hasReductions: 'has_reductions',
  ErrorCode.draftExists: 'draft_exists',
  ErrorCode.refundForbidden: 'refund_forbidden',
  ErrorCode.doesNotAddUp: 'does_not_add_up',
  ErrorCode.ended: 'ended',
  ErrorCode.currencyInUse: 'currency_in_use',
  ErrorCode.withPatient: 'with_patient',
  ErrorCode.notWithPatient: 'not_with_patient',
  ErrorCode.alreadySigned: 'already_signed',
  ErrorCode.wrongPassword: 'wrong_password',
  ErrorCode.noText: 'no_text',
  ErrorCode.reviewedByThisProfession: 'reviewed_by_this_profession',
  ErrorCode.sessionEnded: 'session_ended',
  ErrorCode.appTooOld: 'app_too_old',
  ErrorCode.beingDeleted: 'being_deleted',
  ErrorCode.accountErased: 'account_erased',
  ErrorCode.accountInUse: 'account_in_use',
  ErrorCode.claimStopped: 'claim_stopped',
  ErrorCode.phoneInUse: 'phone_in_use',
  ErrorCode.proofNeeded: 'proof_needed',
  ErrorCode.phoneUnproven: 'phone_unproven',
  ErrorCode.familyFull: 'family_full',
  ErrorCode.isHolder: 'is_holder',
  ErrorCode.noMatch: 'no_match',
  ErrorCode.receptionNeeded: 'reception_needed',
  ErrorCode.noOwnChart: 'no_own_chart',
  ErrorCode.attemptGone: 'attempt_gone',
  ErrorCode.isMinor: 'is_minor',
  ErrorCode.otherPhone: 'other_phone',
  ErrorCode.notActive: 'not_active',
  ErrorCode.tooEarly: 'too_early',
  ErrorCode.nothingToday: 'nothing_today',
  ErrorCode.approvalWaiting: 'approval_waiting',
  ErrorCode.checkInOff: 'check_in_off',
  ErrorCode.receptionOnly: 'reception_only',
  ErrorCode.notSelfRecorded: 'not_self_recorded',
  ErrorCode.pushOff: 'push_off',
  ErrorCode.withdrawn: 'withdrawn',
};

const _$ConsentOfferEnumMap = {
  ConsentOffer.general: 'general',
  ConsentOffer.paper: 'paper',
  ConsentOffer.write: 'write',
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$AccessReasonEnumMap = {
  AccessReason.clinicalToggleOff: 'clinical_toggle_off',
  AccessReason.hideWindowPassed: 'hide_window_passed',
};

const _$CurrencyLockReasonEnumMap = {
  CurrencyLockReason.payment: 'payment',
  CurrencyLockReason.deposit: 'deposit',
};

const _$PlaceKindEnumMap = {PlaceKind.city: 'city', PlaceKind.area: 'area'};

const _$SessionEndReasonEnumMap = {
  SessionEndReason.idle: 'idle',
  SessionEndReason.absolute: 'absolute',
  SessionEndReason.ended: 'ended',
  SessionEndReason.supportEnded: 'support_ended',
};

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};

const _$AppointmentStatusEnumMap = {
  AppointmentStatus.booked: 'booked',
  AppointmentStatus.confirmed: 'confirmed',
  AppointmentStatus.waiting: 'waiting',
  AppointmentStatus.inRoom: 'in_room',
  AppointmentStatus.done: 'done',
  AppointmentStatus.noShow: 'no_show',
  AppointmentStatus.cancelled: 'cancelled',
};
