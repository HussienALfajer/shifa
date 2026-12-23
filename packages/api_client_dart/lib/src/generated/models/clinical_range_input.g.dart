// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_range_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalRangeInput _$ClinicalRangeInputFromJson(Map<String, dynamic> json) =>
    ClinicalRangeInput(
      band: $enumDecode(_$AgeBandEnumMap, json['band']),
      high: json['high'] as String?,
      low: json['low'] as String?,
      vital: $enumDecode(_$RangedVitalEnumMap, json['vital']),
    );

Map<String, dynamic> _$ClinicalRangeInputToJson(ClinicalRangeInput instance) =>
    <String, dynamic>{
      'band': instance.band,
      'high': instance.high,
      'low': instance.low,
      'vital': instance.vital,
    };

const _$AgeBandEnumMap = {
  AgeBand.infant: 'infant',
  AgeBand.child: 'child',
  AgeBand.adult: 'adult',
};

const _$RangedVitalEnumMap = {
  RangedVital.systolic: 'systolic',
  RangedVital.diastolic: 'diastolic',
  RangedVital.pulse: 'pulse',
  RangedVital.temperature: 'temperature',
  RangedVital.spo2: 'spo2',
  RangedVital.bmi: 'bmi',
};
