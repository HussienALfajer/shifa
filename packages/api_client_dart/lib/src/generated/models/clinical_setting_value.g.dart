// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_setting_value.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalSettingValue _$ClinicalSettingValueFromJson(
  Map<String, dynamic> json,
) => ClinicalSettingValue(
  high: json['high'] as String?,
  low: json['low'] as String?,
  value: json['value'] as String?,
);

Map<String, dynamic> _$ClinicalSettingValueToJson(
  ClinicalSettingValue instance,
) => <String, dynamic>{
  'high': instance.high,
  'low': instance.low,
  'value': instance.value,
};
