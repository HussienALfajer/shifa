// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_settings_changes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalSettingsChanges _$ClinicalSettingsChangesFromJson(
  Map<String, dynamic> json,
) => ClinicalSettingsChanges(
  items: (json['items'] as List<dynamic>)
      .map((e) => ClinicalSettingsChange.fromJson(e as Map<String, dynamic>))
      .toList(),
  next: json['next'] as String?,
);

Map<String, dynamic> _$ClinicalSettingsChangesToJson(
  ClinicalSettingsChanges instance,
) => <String, dynamic>{'items': instance.items, 'next': instance.next};
