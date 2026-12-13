// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'allocation_input.dart';
import 'billing_currency.dart';
import 'credit_minor.dart';
import 'payment_tender.dart';
import 'receipt_kind.dart';
import 'residue_choice.dart';

part 'payment_request.g.dart';

@JsonSerializable()
class PaymentRequest {
  const PaymentRequest({
    required this.changeCurrencies,
    required this.commandId,
    required this.deviceTime,
    required this.invoiceIds,
    required this.kind,
    required this.ratesSeen,
    required this.tenders,
    this.allocation,
    this.patientId,
    this.residue,
    this.useCredit,
  });

  factory PaymentRequest.fromJson(Map<String, Object?> json) =>
      _$PaymentRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final List<AllocationInput>? allocation;
  final List<BillingCurrency> changeCurrencies;
  final String commandId;
  final DateTime deviceTime;
  final List<String> invoiceIds;
  final ReceiptKind kind;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  final List<String> ratesSeen;
  @JsonKey(includeIfNull: false)
  final ResidueChoice? residue;
  final List<PaymentTender> tenders;
  @JsonKey(includeIfNull: false)
  final CreditMinor? useCredit;

  Map<String, Object?> toJson() => _$PaymentRequestToJson(this);
}
