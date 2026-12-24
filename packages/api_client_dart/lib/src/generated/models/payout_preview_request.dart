// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'payout_source.dart';

part 'payout_preview_request.g.dart';

@JsonSerializable()
class PayoutPreviewRequest {
  const PayoutPreviewRequest({
    required this.currency,
    required this.source,
    this.all,
    this.amount,
  });

  factory PayoutPreviewRequest.fromJson(Map<String, Object?> json) =>
      _$PayoutPreviewRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final bool? all;
  @JsonKey(includeIfNull: false)
  final String? amount;
  final BillingCurrency currency;
  final PayoutSource source;

  Map<String, Object?> toJson() => _$PayoutPreviewRequestToJson(this);
}
