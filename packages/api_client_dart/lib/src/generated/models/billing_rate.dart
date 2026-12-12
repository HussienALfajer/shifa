// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'rate_scope.dart';
import 'rate_source.dart';

part 'billing_rate.g.dart';

@JsonSerializable()
class BillingRate {
  const BillingRate({
    required this.authorName,
    required this.baseValue,
    required this.branchId,
    required this.changePct,
    required this.currency,
    required this.effectiveAt,
    required this.endsBranchOverride,
    required this.enteredAt,
    required this.give,
    required this.id,
    required this.note,
    required this.reason,
    required this.receive,
    required this.scope,
    required this.source,
  });

  factory BillingRate.fromJson(Map<String, Object?> json) =>
      _$BillingRateFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? authorName;

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final BillingCurrency baseValue;
  @JsonKey(includeIfNull: true)
  final String? branchId;
  @JsonKey(includeIfNull: true)
  final String? changePct;
  final BillingCurrency currency;
  final DateTime effectiveAt;
  final bool endsBranchOverride;
  final DateTime enteredAt;
  @JsonKey(includeIfNull: true)
  final String? give;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final String? reason;
  @JsonKey(includeIfNull: true)
  final String? receive;
  final RateScope scope;
  final RateSource source;

  Map<String, Object?> toJson() => _$BillingRateToJson(this);
}
