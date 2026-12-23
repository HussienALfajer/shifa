// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_settings_change.dart';

part 'clinical_settings_changes.g.dart';

@JsonSerializable()
class ClinicalSettingsChanges {
  const ClinicalSettingsChanges({required this.items, required this.next});

  factory ClinicalSettingsChanges.fromJson(Map<String, Object?> json) =>
      _$ClinicalSettingsChangesFromJson(json);

  final List<ClinicalSettingsChange> items;
  @JsonKey(includeIfNull: true)
  final String? next;

  Map<String, Object?> toJson() => _$ClinicalSettingsChangesToJson(this);
}
