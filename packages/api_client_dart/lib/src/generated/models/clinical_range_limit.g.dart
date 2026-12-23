// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_range_limit.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalRangeLimit _$ClinicalRangeLimitFromJson(Map<String, dynamic> json) =>
    ClinicalRangeLimit(
      max: json['max'] as String,
      min: json['min'] as String,
      scale: (json['scale'] as num).toInt(),
      vital: $enumDecode(_$RangedVitalEnumMap, json['vital']),
    );

Map<String, dynamic> _$ClinicalRangeLimitToJson(ClinicalRangeLimit instance) =>
    <String, dynamic>{
      'max': instance.max,
      'min': instance.min,
      'scale': instance.scale,
      'vital': instance.vital,
    };

const _$RangedVitalEnumMap = {
  RangedVital.systolic: 'systolic',
  RangedVital.diastolic: 'diastolic',
  RangedVital.pulse: 'pulse',
  RangedVital.temperature: 'temperature',
  RangedVital.spo2: 'spo2',
  RangedVital.bmi: 'bmi',
};
