// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'access_reason.dart';
import 'already_decided.dart';
import 'answer_handled.dart';
import 'appointment_status.dart';
import 'billing_currency.dart';
import 'booking_limit.dart';
import 'consent_offer.dart';
import 'currency_lock_reason.dart';
import 'currency_plan.dart';
import 'document_number.dart';
import 'duplicate_candidate.dart';
import 'error_code.dart';
import 'existing_drug.dart';
import 'held_record.dart';
import 'invoice.dart';
import 'invoice_state.dart';
import 'limit_reached.dart';
import 'money.dart';
import 'next_free.dart';
import 'payout_preview.dart';
import 'place_kind.dart';
import 'plan_copy.dart';
import 'prescription.dart';
import 'prescription_draft.dart';
import 'print_settings.dart';
import 'public_page_check.dart';
import 'queue_call.dart';
import 'queue_card.dart';
import 'rates_now.dart';
import 'refund_cap.dart';
import 'reply_handled.dart';
import 'report_draft.dart';
import 'request_handled.dart';
import 'review_ended.dart';
import 'session_end_reason.dart';
import 'shift_overlap.dart';
import 'stale_change.dart';
import 'statement.dart';
import 'statement_month.dart';
import 'support_ended.dart';
import 'task_taken.dart';
import 'unacknowledged_line.dart';
import 'validation_issue.dart';
import 'visit_conflict.dart';
import 'visit_section.dart';
import 'vital_outside_limits.dart';
import 'voice_settings.dart';

part 'error_body.g.dart';

@JsonSerializable()
class ErrorBody {
  const ErrorBody({
    required this.message,
    required this.code,
    this.firstPostingAt,
    this.bookingLimit,
    this.call,
    this.candidates,
    this.cap,
    this.card,
    this.changePct,
    this.changedFields,
    this.clinicPhone,
    this.answerHandled,
    this.confirmPct,
    this.conflicts,
    this.consentNumber,
    this.consentOffers,
    this.currency,
    this.dailyLimit,
    this.decided,
    this.details,
    this.difference,
    this.documentId,
    this.drafts,
    this.drug,
    this.existingName,
    this.fieldKeys,
    this.fields,
    this.accessReason,
    this.held,
    this.holds,
    this.invoice,
    this.invoiceId,
    this.itemIds,
    this.limit,
    this.limitPct,
    this.limitReached,
    this.lineAllergies,
    this.lineIds,
    this.lockReason,
    this.maxBytes,
    this.maxPct,
    this.attemptsLeft,
    this.missing,
    this.month,
    this.nearest,
    this.nextAllowedAt,
    this.offset,
    this.opensAt,
    this.pageChecks,
    this.paid,
    this.payoutPreview,
    this.place,
    this.planCopy,
    this.voice,
    this.prescription,
    this.previous,
    this.printSettings,
    this.rates,
    this.readyKey,
    this.reason,
    this.recordIds,
    this.replyHandled,
    this.reportDraft,
    this.requestHandled,
    this.reviewEnded,
    this.rows,
    this.savedSections,
    this.serviceCode,
    this.serviceId,
    this.serviceIds,
    this.sessionId,
    this.sessionIds,
    this.shiftOverlap,
    this.stale,
    this.state,
    this.statement,
    this.status,
    this.supportEnded,
    this.taken,
    this.until,
    this.visitIds,
    this.plans,
  });

  factory ErrorBody.fromJson(Map<String, Object?> json) =>
      _$ErrorBodyFromJson(json);

  @JsonKey(includeIfNull: false)
  final AccessReason? accessReason;
  @JsonKey(includeIfNull: false)
  final AnswerHandled? answerHandled;
  @JsonKey(includeIfNull: false)
  final int? attemptsLeft;
  @JsonKey(includeIfNull: false)
  final BookingLimit? bookingLimit;
  @JsonKey(includeIfNull: false)
  final QueueCall? call;
  @JsonKey(includeIfNull: false)
  final List<DuplicateCandidate>? candidates;
  @JsonKey(includeIfNull: false)
  final RefundCap? cap;
  @JsonKey(includeIfNull: false)
  final QueueCard? card;
  @JsonKey(includeIfNull: false)
  final String? changePct;
  @JsonKey(includeIfNull: false)
  final List<String>? changedFields;
  @JsonKey(includeIfNull: false)
  final String? clinicPhone;
  final ErrorCode code;
  @JsonKey(includeIfNull: false)
  final String? confirmPct;
  @JsonKey(includeIfNull: false)
  final List<VisitConflict>? conflicts;
  @JsonKey(includeIfNull: false)
  final DocumentNumber? consentNumber;
  @JsonKey(includeIfNull: false)
  final List<ConsentOffer>? consentOffers;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  @JsonKey(includeIfNull: false)
  final int? dailyLimit;
  @JsonKey(includeIfNull: false)
  final AlreadyDecided? decided;
  @JsonKey(includeIfNull: false)
  final List<ValidationIssue>? details;
  @JsonKey(includeIfNull: false)
  final Money? difference;
  @JsonKey(includeIfNull: false)
  final String? documentId;
  @JsonKey(includeIfNull: false)
  final List<PrescriptionDraft>? drafts;
  @JsonKey(includeIfNull: false)
  final ExistingDrug? drug;
  @JsonKey(includeIfNull: false)
  final String? existingName;
  @JsonKey(includeIfNull: false)
  final List<String>? fieldKeys;
  @JsonKey(includeIfNull: false)
  final List<VitalOutsideLimits>? fields;
  @JsonKey(includeIfNull: false)
  final DateTime? firstPostingAt;
  @JsonKey(includeIfNull: false)
  final List<HeldRecord>? held;
  @JsonKey(includeIfNull: false)
  final Money? holds;
  @JsonKey(includeIfNull: false)
  final Invoice? invoice;
  @JsonKey(includeIfNull: false)
  final String? invoiceId;
  @JsonKey(includeIfNull: false)
  final List<String>? itemIds;
  @JsonKey(includeIfNull: false)
  final int? limit;
  @JsonKey(includeIfNull: false)
  final String? limitPct;
  @JsonKey(includeIfNull: false)
  final LimitReached? limitReached;
  @JsonKey(includeIfNull: false)
  final List<UnacknowledgedLine>? lineAllergies;
  @JsonKey(includeIfNull: false)
  final List<String>? lineIds;
  @JsonKey(includeIfNull: false)
  final CurrencyLockReason? lockReason;
  @JsonKey(includeIfNull: false)
  final int? maxBytes;
  @JsonKey(includeIfNull: false)
  final String? maxPct;
  final String message;
  @JsonKey(includeIfNull: false)
  final int? missing;
  @JsonKey(includeIfNull: false)
  final StatementMonth? month;
  @JsonKey(includeIfNull: false)
  final List<NextFree>? nearest;
  @JsonKey(includeIfNull: false)
  final DateTime? nextAllowedAt;
  @JsonKey(includeIfNull: false)
  final int? offset;
  @JsonKey(includeIfNull: false)
  final DateTime? opensAt;
  @JsonKey(includeIfNull: false)
  final List<PublicPageCheck>? pageChecks;
  @JsonKey(includeIfNull: false)
  final Money? paid;
  @JsonKey(includeIfNull: false)
  final PayoutPreview? payoutPreview;
  @JsonKey(includeIfNull: false)
  final PlaceKind? place;
  @JsonKey(includeIfNull: false)
  final PlanCopy? planCopy;
  @JsonKey(includeIfNull: false)
  final List<CurrencyPlan>? plans;
  @JsonKey(includeIfNull: false)
  final Prescription? prescription;
  @JsonKey(includeIfNull: false)
  final String? previous;
  @JsonKey(includeIfNull: false)
  final PrintSettings? printSettings;
  @JsonKey(includeIfNull: false)
  final RatesNow? rates;
  @JsonKey(includeIfNull: false)
  final String? readyKey;
  @JsonKey(includeIfNull: false)
  final SessionEndReason? reason;
  @JsonKey(includeIfNull: false)
  final List<String>? recordIds;
  @JsonKey(includeIfNull: false)
  final ReplyHandled? replyHandled;
  @JsonKey(includeIfNull: false)
  final ReportDraft? reportDraft;
  @JsonKey(includeIfNull: false)
  final RequestHandled? requestHandled;
  @JsonKey(includeIfNull: false)
  final ReviewEnded? reviewEnded;
  @JsonKey(includeIfNull: false)
  final int? rows;
  @JsonKey(includeIfNull: false)
  final List<VisitSection>? savedSections;
  @JsonKey(includeIfNull: false)
  final String? serviceCode;
  @JsonKey(includeIfNull: false)
  final String? serviceId;
  @JsonKey(includeIfNull: false)
  final List<String>? serviceIds;
  @JsonKey(includeIfNull: false)
  final String? sessionId;
  @JsonKey(includeIfNull: false)
  final List<String>? sessionIds;
  @JsonKey(includeIfNull: false)
  final ShiftOverlap? shiftOverlap;
  @JsonKey(includeIfNull: false)
  final StaleChange? stale;
  @JsonKey(includeIfNull: false)
  final InvoiceState? state;
  @JsonKey(includeIfNull: false)
  final Statement? statement;
  @JsonKey(includeIfNull: false)
  final AppointmentStatus? status;
  @JsonKey(includeIfNull: false)
  final SupportEnded? supportEnded;
  @JsonKey(includeIfNull: false)
  final TaskTaken? taken;
  @JsonKey(includeIfNull: false)
  final DateTime? until;
  @JsonKey(includeIfNull: false)
  final List<String>? visitIds;
  @JsonKey(includeIfNull: false)
  final VoiceSettings? voice;

  Map<String, Object?> toJson() => _$ErrorBodyToJson(this);
}
