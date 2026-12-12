// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_rate.dart';
import 'rates_now.dart';

part 'enter_rate_result.g.dart';

@JsonSerializable()
class EnterRateResult {
  const EnterRateResult({required this.now, required this.rate});

  factory EnterRateResult.fromJson(Map<String, Object?> json) =>
      _$EnterRateResultFromJson(json);

  @JsonKey(includeIfNull: true)
  final RatesNow? now;
  final BillingRate rate;

  Map<String, Object?> toJson() => _$EnterRateResultToJson(this);
}
