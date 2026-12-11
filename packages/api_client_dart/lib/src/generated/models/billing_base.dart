// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';

part 'billing_base.g.dart';

@JsonSerializable()
class BillingBase {
  const BillingBase({
    required this.currency,
    required this.firstPostingAt,
    required this.locked,
  });

  factory BillingBase.fromJson(Map<String, Object?> json) =>
      _$BillingBaseFromJson(json);

  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final DateTime? firstPostingAt;
  final bool locked;

  Map<String, Object?> toJson() => _$BillingBaseToJson(this);
}
