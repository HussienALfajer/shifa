// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'patient_app_branch.dart';
import 'patient_app_kinds.dart';

part 'patient_app_settings.g.dart';

@JsonSerializable()
class PatientAppSettings {
  const PatientAppSettings({
    required this.appSince,
    required this.branches,
    required this.kinds,
    required this.nearDefault,
    required this.selfCheckIn,
    required this.version,
  });

  factory PatientAppSettings.fromJson(Map<String, Object?> json) =>
      _$PatientAppSettingsFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? appSince;
  final List<PatientAppBranch> branches;
  final PatientAppKinds kinds;
  final int nearDefault;
  final bool selfCheckIn;
  final int version;

  Map<String, Object?> toJson() => _$PatientAppSettingsToJson(this);
}
