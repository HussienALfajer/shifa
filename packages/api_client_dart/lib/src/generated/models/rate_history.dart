// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'billing_rate.dart';

part 'rate_history.g.dart';

@JsonSerializable()
class RateHistory {
  const RateHistory({
    required this.current,
    required this.items,
    required this.nextCursor,
    required this.total,
  });

  factory RateHistory.fromJson(Map<String, Object?> json) =>
      _$RateHistoryFromJson(json);

  @JsonKey(includeIfNull: true)
  final BillingRate? current;
  final List<BillingRate> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final int total;

  Map<String, Object?> toJson() => _$RateHistoryToJson(this);
}
