// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_currency.dart';
import 'billing_rate.dart';
import 'rate_state.dart';

part 'rate_now.g.dart';

@JsonSerializable()
class RateNow {
  const RateNow({
    required this.clinicRate,
    required this.currency,
    required this.current,
    required this.lastRateBeforeToday,
    required this.state,
  });

  factory RateNow.fromJson(Map<String, Object?> json) =>
      _$RateNowFromJson(json);

  @JsonKey(includeIfNull: true)
  final BillingRate? clinicRate;
  final BillingCurrency currency;
  @JsonKey(includeIfNull: true)
  final BillingRate? current;
  @JsonKey(includeIfNull: true)
  final BillingRate? lastRateBeforeToday;
  final RateState state;

  Map<String, Object?> toJson() => _$RateNowToJson(this);
}
