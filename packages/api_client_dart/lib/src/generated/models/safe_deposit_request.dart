// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'billing_currency.dart';

part 'safe_deposit_request.g.dart';

@JsonSerializable()
class SafeDepositRequest {
  const SafeDepositRequest({
    required this.amount,
    required this.commandId,
    required this.currency,
    required this.deviceTime,
    this.note,
  });

  factory SafeDepositRequest.fromJson(Map<String, Object?> json) =>
      _$SafeDepositRequestFromJson(json);

  final AmountMinor amount;
  final String commandId;
  final BillingCurrency currency;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final String? note;

  Map<String, Object?> toJson() => _$SafeDepositRequestToJson(this);
}
