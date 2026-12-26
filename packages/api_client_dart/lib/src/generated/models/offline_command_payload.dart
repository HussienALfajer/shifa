// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'create_patient_request.dart';
import 'discount_input.dart';
import 'discount_reason_code.dart';
import 'offline_invoice_line.dart';
import 'offline_rate_seen.dart';
import 'offline_tender.dart';
import 'queue_move_to.dart';
import 'refund_line_input.dart';
import 'refund_to.dart';
import 'residue_choice.dart';

part 'offline_command_payload.g.dart';

@JsonSerializable()
class OfflineCommandPayload {
  const OfflineCommandPayload({
    this.invoiceRefs,
    this.appointmentId,
    this.arrived,
    this.branchId,
    this.changeCurrencies,
    this.currency,
    this.discount,
    this.discountReasonCode,
    this.doctorMemberId,
    this.doneAppointmentId,
    this.dueSeen,
    this.invoiceRef,
    this.afterAppointmentId,
    this.lines,
    this.minutes,
    this.note,
    this.patient,
    this.patientId,
    this.patientRef,
    this.provisionalFileNumber,
    this.provisionalNumber,
    this.provisionalTicketNumber,
    this.provisionalToken,
    this.queueId,
    this.useCredit,
    this.reason,
    this.reasonCode,
    this.receiptRef,
    this.refundLines,
    this.refundTo,
    this.residue,
    this.roomId,
    this.sessionId,
    this.started,
    this.tenders,
    this.to,
    this.typeId,
    this.ratesSeen,
  });

  factory OfflineCommandPayload.fromJson(Map<String, Object?> json) =>
      _$OfflineCommandPayloadFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? afterAppointmentId;
  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  @JsonKey(includeIfNull: false)
  final bool? arrived;
  @JsonKey(includeIfNull: false)
  final String? branchId;
  @JsonKey(includeIfNull: false)
  final List<BillingCurrency>? changeCurrencies;
  @JsonKey(includeIfNull: false)
  final BillingCurrency? currency;
  @JsonKey(includeIfNull: false)
  final DiscountInput? discount;
  @JsonKey(includeIfNull: false)
  final DiscountReasonCode? discountReasonCode;
  @JsonKey(includeIfNull: false)
  final String? doctorMemberId;
  @JsonKey(includeIfNull: false)
  final String? doneAppointmentId;
  @JsonKey(includeIfNull: false)
  final String? dueSeen;
  @JsonKey(includeIfNull: false)
  final String? invoiceRef;
  @JsonKey(includeIfNull: false)
  final List<String>? invoiceRefs;
  @JsonKey(includeIfNull: false)
  final List<OfflineInvoiceLine>? lines;
  @JsonKey(includeIfNull: false)
  final int? minutes;
  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: false)
  final CreatePatientRequest? patient;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  @JsonKey(includeIfNull: false)
  final String? patientRef;
  @JsonKey(includeIfNull: false)
  final int? provisionalFileNumber;
  @JsonKey(includeIfNull: false)
  final int? provisionalNumber;
  @JsonKey(includeIfNull: false)
  final int? provisionalTicketNumber;
  @JsonKey(includeIfNull: false)
  final String? provisionalToken;
  @JsonKey(includeIfNull: false)
  final String? queueId;
  @JsonKey(includeIfNull: false)
  final List<OfflineRateSeen>? ratesSeen;
  @JsonKey(includeIfNull: false)
  final String? reason;
  @JsonKey(includeIfNull: false)
  final String? reasonCode;
  @JsonKey(includeIfNull: false)
  final String? receiptRef;
  @JsonKey(includeIfNull: false)
  final List<RefundLineInput>? refundLines;
  @JsonKey(includeIfNull: false)
  final RefundTo? refundTo;
  @JsonKey(includeIfNull: false)
  final ResidueChoice? residue;
  @JsonKey(includeIfNull: false)
  final String? roomId;
  @JsonKey(includeIfNull: false)
  final String? sessionId;
  @JsonKey(includeIfNull: false)
  final bool? started;
  @JsonKey(includeIfNull: false)
  final List<OfflineTender>? tenders;
  @JsonKey(includeIfNull: false)
  final QueueMoveTo? to;
  @JsonKey(includeIfNull: false)
  final String? typeId;
  @JsonKey(includeIfNull: false)
  final String? useCredit;

  Map<String, Object?> toJson() => _$OfflineCommandPayloadToJson(this);
}
