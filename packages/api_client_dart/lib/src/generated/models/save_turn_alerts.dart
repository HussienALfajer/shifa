// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_turn_alerts.g.dart';

@JsonSerializable()
class SaveTurnAlerts {
  const SaveTurnAlerts({required this.near, required this.travelMinutes});

  factory SaveTurnAlerts.fromJson(Map<String, Object?> json) =>
      _$SaveTurnAlertsFromJson(json);

  @JsonKey(includeIfNull: true)
  final dynamic near;
  @JsonKey(includeIfNull: true)
  final int? travelMinutes;

  Map<String, Object?> toJson() => _$SaveTurnAlertsToJson(this);
}
