// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'billing_rate.dart';
import 'rate_now.dart';

part 'rates_now.g.dart';

@JsonSerializable()
class RatesNow {
  const RatesNow({
    required this.baseValue,
    required this.branchId,
    required this.enabled,
    required this.next,
    required this.rates,
    required this.serverTime,
    required this.staleHours,
  });

  factory RatesNow.fromJson(Map<String, Object?> json) =>
      _$RatesNowFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final BillingCurrency baseValue;
  final String branchId;
  final List<BillingCurrency> enabled;
  final List<BillingRate> next;
  final List<RateNow> rates;
  final DateTime serverTime;
  final int staleHours;

  Map<String, Object?> toJson() => _$RatesNowToJson(this);
}
