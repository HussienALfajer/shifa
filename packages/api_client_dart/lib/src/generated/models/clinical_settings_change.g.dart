// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_settings_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalSettingsChange _$ClinicalSettingsChangeFromJson(
  Map<String, dynamic> json,
) => ClinicalSettingsChange(
  after: ClinicalSettingValue.fromJson(json['after'] as Map<String, dynamic>),
  at: DateTime.parse(json['at'] as String),
  before: ClinicalSettingValue.fromJson(json['before'] as Map<String, dynamic>),
  byName: json['byName'] as String?,
  id: json['id'] as String,
  key: json['key'] as String,
);

Map<String, dynamic> _$ClinicalSettingsChangeToJson(
  ClinicalSettingsChange instance,
) => <String, dynamic>{
  'after': instance.after,
  'at': instance.at.toIso8601String(),
  'before': instance.before,
  'byName': instance.byName,
  'id': instance.id,
  'key': instance.key,
};
