// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'offline_rate_seen.g.dart';

@JsonSerializable()
class OfflineRateSeen {
  const OfflineRateSeen({
    required this.give,
    required this.rateId,
    required this.receive,
  });

  factory OfflineRateSeen.fromJson(Map<String, Object?> json) =>
      _$OfflineRateSeenFromJson(json);

  final String give;
  final String rateId;
  final String receive;

  Map<String, Object?> toJson() => _$OfflineRateSeenToJson(this);
}
