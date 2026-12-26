// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'signed_amount_minor.dart';

part 'float_adjustment_request.g.dart';

@JsonSerializable()
class FloatAdjustmentRequest {
  const FloatAdjustmentRequest({
    required this.amount,
    required this.commandId,
    required this.currency,
    required this.deviceTime,
    required this.note,
  });

  factory FloatAdjustmentRequest.fromJson(Map<String, Object?> json) =>
      _$FloatAdjustmentRequestFromJson(json);

  final SignedAmountMinor amount;
  final String commandId;
  final BillingCurrency currency;
  final DateTime deviceTime;
  final String note;

  Map<String, Object?> toJson() => _$FloatAdjustmentRequestToJson(this);
}
