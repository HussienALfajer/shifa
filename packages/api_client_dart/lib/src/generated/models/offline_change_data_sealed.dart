// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_source.dart';
import 'appointment_status.dart';
import 'billing_currency.dart';
import 'billing_rate.dart';
import 'currency_lock_reason.dart';
import 'discount_reason_code.dart';
import 'equivalents.dart';
import 'invoice_discount.dart';
import 'invoice_doctor.dart';
import 'invoice_line.dart';
import 'invoice_patient.dart';
import 'invoice_payment.dart';
import 'invoice_reduction.dart';
import 'invoice_state.dart';
import 'invoice_totals.dart';
import 'invoice_voided.dart';
import 'money.dart';
import 'offline_counter.dart';
import 'open_invoice_ref.dart';
import 'opt_in_invite.dart';
import 'plan.dart';
import 'queue_card.dart';
import 'rate_now.dart';
import 'receipt_allocation.dart';
import 'receipt_kind.dart';
import 'receipt_line.dart';
import 'refund_reason_code.dart';
import 'service_price_source.dart';
import 'session_state.dart';
import 'sex.dart';
import 'waiting_approval.dart';
import 'offline_doctor_day.dart';
import 'offline_appointment.dart';
import 'offline_patient.dart';
import 'invoice.dart';
import 'receipt.dart';
import 'offline_rates.dart';
import 'branch_service.dart';
import 'offline_session.dart';

part 'offline_change_data_sealed.g.dart';

@JsonSerializable(createFactory: false)
sealed class OfflineChangeDataSealed {
  const OfflineChangeDataSealed();

  factory OfflineChangeDataSealed.fromJson(Map<String, dynamic> json) =>
      OfflineChangeDataSealedDeserializer.tryDeserialize(json);

  Map<String, dynamic> toJson();
}

extension OfflineChangeDataSealedDeserializer on OfflineChangeDataSealed {
  static OfflineChangeDataSealed tryDeserialize(Map<String, dynamic> json) {
    try {
      return OfflineChangeDataSealedOfflineDoctorDay.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflineAppointment.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflinePatient.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedInvoice.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedReceipt.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflineRates.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedBranchService.fromJson(json);
    } catch (_) {}
    try {
      return OfflineChangeDataSealedOfflineSession.fromJson(json);
    } catch (_) {}

    throw FormatException(
      'Could not determine the correct type for OfflineChangeDataSealed from: $json',
    );
  }
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineDoctorDay extends OfflineChangeDataSealed
    implements OfflineDoctorDay {
  @override
  final List<QueueCard> cards;
  @override
  final List<OfflineCounter> counters;

  const OfflineChangeDataSealedOfflineDoctorDay({
    required this.cards,
    required this.counters,
  });

  factory OfflineChangeDataSealedOfflineDoctorDay.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineDoctorDayFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineDoctorDayToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineAppointment extends OfflineChangeDataSealed
    implements OfflineAppointment {
  @override
  final WaitingApproval? approval;
  @override
  final DateTime endsAt;
  @override
  final String id;
  @override
  final String memberId;
  @override
  final String patientId;
  @override
  final String? queueId;
  @override
  final String? roomId;
  @override
  final AppointmentSource source;
  @override
  final DateTime startsAt;
  @override
  final AppointmentStatus status;
  @override
  final int? ticketNumber;
  @override
  final String typeId;
  @override
  final DateTime updatedAt;

  const OfflineChangeDataSealedOfflineAppointment({
    required this.approval,
    required this.endsAt,
    required this.id,
    required this.memberId,
    required this.patientId,
    required this.queueId,
    required this.roomId,
    required this.source,
    required this.startsAt,
    required this.status,
    required this.ticketNumber,
    required this.typeId,
    required this.updatedAt,
  });

  factory OfflineChangeDataSealedOfflineAppointment.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineAppointmentFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineAppointmentToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflinePatient extends OfflineChangeDataSealed
    implements OfflinePatient {
  @override
  final int ageYears;
  @override
  final String contactPhone;
  @override
  final String displayName;
  @override
  final int fileNumber;
  @override
  final String id;
  @override
  final int noShowCount;
  @override
  final OptInInvite? optIn;
  @override
  final Sex sex;

  const OfflineChangeDataSealedOfflinePatient({
    required this.ageYears,
    required this.contactPhone,
    required this.displayName,
    required this.fileNumber,
    required this.id,
    required this.noShowCount,
    required this.optIn,
    required this.sex,
  });

  factory OfflineChangeDataSealedOfflinePatient.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflinePatientFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflinePatientToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedInvoice extends OfflineChangeDataSealed
    implements Invoice {
  @override
  final String? appointmentId;
  @override
  final String branchId;
  @override
  final DateTime createdAt;
  @override
  final BillingCurrency currency;
  @override
  final bool currencyLocked;
  @override
  final InvoiceDiscount? discount;
  @override
  final DiscountReasonCode? discountReasonCode;
  @override
  final InvoiceDoctor doctor;
  @override
  final Money due;
  @override
  final Equivalents equivalents;
  @override
  final String id;
  @override
  final DateTime? issuedAt;
  @override
  final String? issuedByName;
  @override
  final List<InvoiceLine> lines;
  @override
  final CurrencyLockReason? lockReason;
  @override
  final String? number;
  @override
  final List<OpenInvoiceRef> openBalanceElsewhere;
  @override
  final InvoicePatient patient;
  @override
  final Money? patientCredit;
  @override
  final List<InvoicePayment> payments;
  @override
  final Plan? plan;
  @override
  final String? planName;
  @override
  final int? provisionalNumber;
  @override
  final List<InvoiceReduction> reductions;
  @override
  final String? replacesId;
  @override
  final InvoiceState state;
  @override
  final InvoiceTotals totals;
  @override
  final int version;
  @override
  final InvoiceVoided? voided;

  const OfflineChangeDataSealedInvoice({
    required this.appointmentId,
    required this.branchId,
    required this.createdAt,
    required this.currency,
    required this.currencyLocked,
    required this.discount,
    required this.discountReasonCode,
    required this.doctor,
    required this.due,
    required this.equivalents,
    required this.id,
    required this.issuedAt,
    required this.issuedByName,
    required this.lines,
    required this.lockReason,
    required this.number,
    required this.openBalanceElsewhere,
    required this.patient,
    required this.patientCredit,
    required this.payments,
    required this.plan,
    required this.planName,
    required this.provisionalNumber,
    required this.reductions,
    required this.replacesId,
    required this.state,
    required this.totals,
    required this.version,
    required this.voided,
  });

  factory OfflineChangeDataSealedInvoice.fromJson(Map<String, dynamic> json) =>
      _$OfflineChangeDataSealedInvoiceFromJson(json);

  @override
  Map<String, dynamic> toJson() => _$OfflineChangeDataSealedInvoiceToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedReceipt extends OfflineChangeDataSealed
    implements Receipt {
  @override
  final List<ReceiptAllocation> allocations;
  @override
  final DateTime at;
  @override
  final String branchId;
  @override
  final String? cashierName;
  @override
  final bool copy;
  @override
  final BillingCurrency currency;
  @override
  final String id;
  @override
  final List<String> invoiceIds;
  @override
  final ReceiptKind kind;
  @override
  final List<ReceiptLine> lines;
  @override
  final String? number;
  @override
  final bool offline;
  @override
  final String patientId;
  @override
  final int? provisionalNumber;
  @override
  final RefundReasonCode? reasonCode;
  @override
  final String? refundsReceiptId;
  @override
  final Money? rounding;
  @override
  final String? sessionId;
  @override
  final Money? toCredit;

  const OfflineChangeDataSealedReceipt({
    required this.allocations,
    required this.at,
    required this.branchId,
    required this.cashierName,
    required this.copy,
    required this.currency,
    required this.id,
    required this.invoiceIds,
    required this.kind,
    required this.lines,
    required this.number,
    required this.offline,
    required this.patientId,
    required this.provisionalNumber,
    required this.reasonCode,
    required this.refundsReceiptId,
    required this.rounding,
    required this.sessionId,
    required this.toCredit,
  });

  factory OfflineChangeDataSealedReceipt.fromJson(Map<String, dynamic> json) =>
      _$OfflineChangeDataSealedReceiptFromJson(json);

  @override
  Map<String, dynamic> toJson() => _$OfflineChangeDataSealedReceiptToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineRates extends OfflineChangeDataSealed
    implements OfflineRates {
  @override
  final BillingCurrency baseValue;
  @override
  final String branchId;
  @override
  final List<BillingCurrency> enabled;
  @override
  final List<BillingRate> next;
  @override
  final List<RateNow> rates;
  @override
  final DateTime serverTime;
  @override
  final int staleHours;
  @override
  final DateTime syncedAt;

  const OfflineChangeDataSealedOfflineRates({
    required this.baseValue,
    required this.branchId,
    required this.enabled,
    required this.next,
    required this.rates,
    required this.serverTime,
    required this.staleHours,
    required this.syncedAt,
  });

  factory OfflineChangeDataSealedOfflineRates.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineRatesFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineRatesToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedBranchService extends OfflineChangeDataSealed
    implements BranchService {
  @override
  final List<String> appointmentTypeIds;
  @override
  final String? code;
  @override
  final BillingCurrency currency;
  @override
  final String id;
  @override
  final String name;
  @override
  final Money price;
  @override
  final ServicePriceSource priceSource;

  const OfflineChangeDataSealedBranchService({
    required this.appointmentTypeIds,
    required this.code,
    required this.currency,
    required this.id,
    required this.name,
    required this.price,
    required this.priceSource,
  });

  factory OfflineChangeDataSealedBranchService.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedBranchServiceFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedBranchServiceToJson(this);
}

@JsonSerializable()
class OfflineChangeDataSealedOfflineSession extends OfflineChangeDataSealed
    implements OfflineSession {
  @override
  final String branchDay;
  @override
  final String branchId;
  @override
  final List<BillingCurrency> currencies;
  @override
  final String id;
  @override
  final DateTime openedAt;
  @override
  final SessionState state;

  const OfflineChangeDataSealedOfflineSession({
    required this.branchDay,
    required this.branchId,
    required this.currencies,
    required this.id,
    required this.openedAt,
    required this.state,
  });

  factory OfflineChangeDataSealedOfflineSession.fromJson(
    Map<String, dynamic> json,
  ) => _$OfflineChangeDataSealedOfflineSessionFromJson(json);

  @override
  Map<String, dynamic> toJson() =>
      _$OfflineChangeDataSealedOfflineSessionToJson(this);
}
