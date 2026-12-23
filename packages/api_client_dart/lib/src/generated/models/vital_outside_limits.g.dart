// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_outside_limits.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalOutsideLimits _$VitalOutsideLimitsFromJson(Map<String, dynamic> json) =>
    VitalOutsideLimits(
      max: json['max'] as String,
      min: json['min'] as String,
      name: $enumDecode(_$VitalNameEnumMap, json['name']),
    );

Map<String, dynamic> _$VitalOutsideLimitsToJson(VitalOutsideLimits instance) =>
    <String, dynamic>{
      'max': instance.max,
      'min': instance.min,
      'name': instance.name,
    };

const _$VitalNameEnumMap = {
  VitalName.systolic: 'systolic',
  VitalName.diastolic: 'diastolic',
  VitalName.pulse: 'pulse',
  VitalName.temperature: 'temperature',
  VitalName.weight: 'weight',
  VitalName.height: 'height',
  VitalName.spo2: 'spo2',
};
