// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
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
import 'open_invoice_ref.dart';
import 'plan.dart';

part 'invoice.g.dart';

@JsonSerializable()
class Invoice {
  const Invoice({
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

  factory Invoice.fromJson(Map<String, Object?> json) =>
      _$InvoiceFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? appointmentId;
  final String branchId;
  final DateTime createdAt;
  final BillingCurrency currency;
  final bool currencyLocked;
  @JsonKey(includeIfNull: true)
  final InvoiceDiscount? discount;
  @JsonKey(includeIfNull: true)
  final DiscountReasonCode? discountReasonCode;
  final InvoiceDoctor doctor;
  final Money due;
  final Equivalents equivalents;
  final String id;
  @JsonKey(includeIfNull: true)
  final DateTime? issuedAt;
  @JsonKey(includeIfNull: true)
  final String? issuedByName;
  final List<InvoiceLine> lines;
  @JsonKey(includeIfNull: true)
  final CurrencyLockReason? lockReason;
  @JsonKey(includeIfNull: true)
  final String? number;
  final List<OpenInvoiceRef> openBalanceElsewhere;
  final InvoicePatient patient;
  @JsonKey(includeIfNull: true)
  final Money? patientCredit;
  final List<InvoicePayment> payments;
  @JsonKey(includeIfNull: true)
  final Plan? plan;
  @JsonKey(includeIfNull: true)
  final String? planName;
  @JsonKey(includeIfNull: true)
  final int? provisionalNumber;
  final List<InvoiceReduction> reductions;
  @JsonKey(includeIfNull: true)
  final String? replacesId;
  final InvoiceState state;
  final InvoiceTotals totals;
  final int version;
  @JsonKey(includeIfNull: true)
  final InvoiceVoided? voided;

  Map<String, Object?> toJson() => _$InvoiceToJson(this);
}
