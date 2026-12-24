// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'payout_source.dart';

part 'payout_request.g.dart';

@JsonSerializable()
class PayoutRequest {
  const PayoutRequest({
    required this.amount,
    required this.commandId,
    required this.currency,
    required this.expectVersion,
    required this.rateId,
    required this.source,
    this.note,
  });

  factory PayoutRequest.fromJson(Map<String, Object?> json) =>
      _$PayoutRequestFromJson(json);

  final String amount;
  final String commandId;
  final BillingCurrency currency;
  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: true)
  final String? rateId;
  final PayoutSource source;

  Map<String, Object?> toJson() => _$PayoutRequestToJson(this);
}
