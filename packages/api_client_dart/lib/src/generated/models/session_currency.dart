// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';
import 'session_late_cash.dart';

part 'session_currency.g.dart';

@JsonSerializable()
class SessionCurrency {
  const SessionCurrency({
    required this.counted,
    required this.currency,
    required this.doctorPayouts,
    required this.expenses,
    required this.float,
    required this.floatAdjustments,
    required this.safeDeposits,
    this.difference,
    this.expected,
    this.lateValue,
    this.lateCounted,
    this.overThreshold,
    this.refundCount,
    this.refunds,
    this.saleCount,
    this.sales,
  });

  factory SessionCurrency.fromJson(Map<String, Object?> json) =>
      _$SessionCurrencyFromJson(json);

  @JsonKey(includeIfNull: true)
  final Money? counted;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: false)
  final Money? difference;
  final Money doctorPayouts;
  @JsonKey(includeIfNull: false)
  final Money? expected;
  final Money expenses;
  final Money float;
  final Money floatAdjustments;

  /// The name has been replaced because it contains a keyword. Original name: `late`.
  @JsonKey(includeIfNull: false, name: 'late')
  final SessionLateCash? lateValue;
  @JsonKey(includeIfNull: false)
  final SessionLateCash? lateCounted;
  @JsonKey(includeIfNull: false)
  final bool? overThreshold;
  @JsonKey(includeIfNull: false)
  final int? refundCount;
  @JsonKey(includeIfNull: false)
  final Money? refunds;
  final Money safeDeposits;
  @JsonKey(includeIfNull: false)
  final int? saleCount;
  @JsonKey(includeIfNull: false)
  final Money? sales;

  Map<String, Object?> toJson() => _$SessionCurrencyToJson(this);
}
