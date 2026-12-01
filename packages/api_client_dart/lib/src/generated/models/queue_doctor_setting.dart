// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_modes_summary.dart';
import 'queue_pending_rule.dart';
import 'queue_walk_in_rule.dart';

part 'queue_doctor_setting.g.dart';

@JsonSerializable()
class QueueDoctorSetting {
  const QueueDoctorSetting({
    required this.defaultRoomId,
    required this.memberId,
    required this.modesSummary,
    required this.n,
    required this.name,
    required this.pending,
    required this.walkInRule,
  });

  factory QueueDoctorSetting.fromJson(Map<String, Object?> json) =>
      _$QueueDoctorSettingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? defaultRoomId;
  final String memberId;
  final QueueModesSummary modesSummary;
  final int n;
  final String name;
  @JsonKey(includeIfNull: true)
  final QueuePendingRule? pending;
  final QueueWalkInRule walkInRule;

  Map<String, Object?> toJson() => _$QueueDoctorSettingToJson(this);
}
