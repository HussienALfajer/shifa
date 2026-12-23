// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_setting_value.dart';

part 'clinical_settings_change.g.dart';

@JsonSerializable()
class ClinicalSettingsChange {
  const ClinicalSettingsChange({
    required this.after,
    required this.at,
    required this.before,
    required this.byName,
    required this.id,
    required this.key,
  });

  factory ClinicalSettingsChange.fromJson(Map<String, Object?> json) =>
      _$ClinicalSettingsChangeFromJson(json);

  final ClinicalSettingValue after;
  final DateTime at;
  final ClinicalSettingValue before;
  @JsonKey(includeIfNull: true)
  final String? byName;
  final String id;
  final String key;

  Map<String, Object?> toJson() => _$ClinicalSettingsChangeToJson(this);
}
