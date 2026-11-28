// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_patients_only_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyPatientsOnlySetting _$MyPatientsOnlySettingFromJson(
  Map<String, dynamic> json,
) => MyPatientsOnlySetting(
  locked: json['locked'] as bool,
  source: $enumDecode(_$SettingSourceEnumMap, json['source']),
  value: json['value'] as bool,
);

Map<String, dynamic> _$MyPatientsOnlySettingToJson(
  MyPatientsOnlySetting instance,
) => <String, dynamic>{
  'locked': instance.locked,
  'source': instance.source,
  'value': instance.value,
};

const _$SettingSourceEnumMap = {
  SettingSource.valueDefault: 'default',
  SettingSource.platform: 'platform',
  SettingSource.plan: 'plan',
  SettingSource.specialtyPack: 'specialty_pack',
  SettingSource.organization: 'organization',
  SettingSource.branch: 'branch',
  SettingSource.practitioner: 'practitioner',
  SettingSource.user: 'user',
};
