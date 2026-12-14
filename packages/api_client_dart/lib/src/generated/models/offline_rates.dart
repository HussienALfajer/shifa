// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'billing_rate.dart';
import 'rate_now.dart';

part 'offline_rates.g.dart';

@JsonSerializable()
class OfflineRates {
  const OfflineRates({
    required this.baseValue,
    required this.branchId,
    required this.enabled,
    required this.next,
    required this.rates,
    required this.serverTime,
    required this.staleHours,
    required this.syncedAt,
  });

  factory OfflineRates.fromJson(Map<String, Object?> json) =>
      _$OfflineRatesFromJson(json);

  /// The name has been replaced because it contains a keyword. Original name: `base`.
  @JsonKey(name: 'base')
  final BillingCurrency baseValue;
  final String branchId;
  final List<BillingCurrency> enabled;
  final List<BillingRate> next;
  final List<RateNow> rates;
  final DateTime serverTime;
  final int staleHours;
  final DateTime syncedAt;

  Map<String, Object?> toJson() => _$OfflineRatesToJson(this);
}
