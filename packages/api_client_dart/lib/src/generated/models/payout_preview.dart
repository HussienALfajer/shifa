// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'payout_source.dart';

part 'payout_preview.g.dart';

@JsonSerializable()
class PayoutPreview {
  const PayoutPreview({
    required this.baseEquivalent,
    required this.closes,
    required this.currency,
    required this.drawerHolds,
    required this.fraction,
    required this.rate,
    required this.rateId,
    required this.rounded,
    required this.source,
    required this.version,
  });

  factory PayoutPreview.fromJson(Map<String, Object?> json) =>
      _$PayoutPreviewFromJson(json);

  final Money baseEquivalent;
  final bool closes;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final Money? drawerHolds;
  final Money fraction;
  final String rate;
  @JsonKey(includeIfNull: true)
  final String? rateId;
  final Money rounded;
  final PayoutSource source;
  final int version;

  Map<String, Object?> toJson() => _$PayoutPreviewToJson(this);
}
