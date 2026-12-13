// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'credit_minor.dart';
import 'payment_tender.dart';
import 'receipt_kind.dart';
import 'residue_choice.dart';

part 'payment_preview_request.g.dart';

@JsonSerializable()
class PaymentPreviewRequest {
  const PaymentPreviewRequest({
    required this.changeCurrencies,
    required this.invoiceIds,
    required this.tenders,
    this.kind,
    this.patientId,
    this.residue,
    this.useCredit,
  });

  factory PaymentPreviewRequest.fromJson(Map<String, Object?> json) =>
      _$PaymentPreviewRequestFromJson(json);

  final List<BillingCurrency> changeCurrencies;
  final List<String> invoiceIds;
  @JsonKey(includeIfNull: false)
  final ReceiptKind? kind;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  @JsonKey(includeIfNull: false)
  final ResidueChoice? residue;
  final List<PaymentTender> tenders;
  @JsonKey(includeIfNull: false)
  final CreditMinor? useCredit;

  Map<String, Object?> toJson() => _$PaymentPreviewRequestToJson(this);
}
