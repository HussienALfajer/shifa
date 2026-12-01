// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'queue_branch_settings.dart';
import 'queue_doctor_setting.dart';
import 'queue_settings_room.dart';

part 'queue_settings.g.dart';

@JsonSerializable()
class QueueSettings {
  const QueueSettings({
    required this.branch,
    required this.doctors,
    required this.rooms,
    required this.updatedAt,
  });

  factory QueueSettings.fromJson(Map<String, Object?> json) =>
      _$QueueSettingsFromJson(json);

  final QueueBranchSettings branch;
  final List<QueueDoctorSetting> doctors;
  final List<QueueSettingsRoom> rooms;
  @JsonKey(includeIfNull: true)
  final DateTime? updatedAt;

  Map<String, Object?> toJson() => _$QueueSettingsToJson(this);
}
