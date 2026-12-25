// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'turn_alerts.g.dart';

@JsonSerializable()
class TurnAlerts {
  const TurnAlerts({required this.near, required this.travelMinutes});

  factory TurnAlerts.fromJson(Map<String, Object?> json) =>
      _$TurnAlertsFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? near;
  @JsonKey(includeIfNull: true)
  final int? travelMinutes;

  Map<String, Object?> toJson() => _$TurnAlertsToJson(this);
}
