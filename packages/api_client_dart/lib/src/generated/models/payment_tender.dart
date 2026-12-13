// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';
import 'rate_override_input.dart';

part 'payment_tender.g.dart';

@JsonSerializable()
class PaymentTender {
  const PaymentTender({
    required this.amount,
    required this.currency,
    this.nonCash,
    this.override,
    this.reference,
  });

  factory PaymentTender.fromJson(Map<String, Object?> json) =>
      _$PaymentTenderFromJson(json);

  final AmountMinor amount;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: false)
  final bool? nonCash;
  @JsonKey(includeIfNull: false)
  final RateOverrideInput? override;
  @JsonKey(includeIfNull: false)
  final String? reference;

  Map<String, Object?> toJson() => _$PaymentTenderToJson(this);
}
