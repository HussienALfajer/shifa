// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_limit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalLimit _$VitalLimitFromJson(Map<String, dynamic> json) => VitalLimit(
  max: json['max'] as String,
  min: json['min'] as String,
  scale: (json['scale'] as num).toInt(),
  vital: $enumDecode(_$VitalNameEnumMap, json['vital']),
);

Map<String, dynamic> _$VitalLimitToJson(VitalLimit instance) =>
    <String, dynamic>{
      'max': instance.max,
      'min': instance.min,
      'scale': instance.scale,
      'vital': instance.vital,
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
