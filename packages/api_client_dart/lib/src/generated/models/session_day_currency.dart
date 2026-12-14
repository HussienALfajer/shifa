// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'money.dart';

part 'session_day_currency.g.dart';

@JsonSerializable()
class SessionDayCurrency {
  const SessionDayCurrency({
    required this.closedCount,
    required this.closedExpected,
    required this.counted,
    required this.currency,
    required this.difference,
    required this.lateValue,
    required this.openNow,
    required this.safeDeposits,
    required this.sessionCount,
  });

  factory SessionDayCurrency.fromJson(Map<String, Object?> json) =>
      _$SessionDayCurrencyFromJson(json);

  final int closedCount;
  final Money closedExpected;
  final Money counted;
  final BillingCurrency currency;
  final Money difference;

  /// The name has been replaced because it contains a keyword. Original name: `late`.
  @JsonKey(name: 'late')
  final Money lateValue;
  final Money openNow;
  final Money safeDeposits;
  final int sessionCount;

  Map<String, Object?> toJson() => _$SessionDayCurrencyToJson(this);
}
