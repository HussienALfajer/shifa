// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_doctor_setting.dart';
import 'queue_branch_settings.dart';

part 'offline_settings.g.dart';

@JsonSerializable()
class OfflineSettings {
  const OfflineSettings({required this.branch, required this.doctors});

  factory OfflineSettings.fromJson(Map<String, Object?> json) =>
      _$OfflineSettingsFromJson(json);

  final QueueBranchSettings branch;
  final List<OfflineDoctorSetting> doctors;

  Map<String, Object?> toJson() => _$OfflineSettingsToJson(this);
}
