// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_context_range.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalContextRange _$VitalContextRangeFromJson(Map<String, dynamic> json) =>
    VitalContextRange(
      high: json['high'] as String?,
      low: json['low'] as String?,
      source: $enumDecode(_$VitalRangeSourceEnumMap, json['source']),
      vital: $enumDecode(_$RangedVitalEnumMap, json['vital']),
    );

Map<String, dynamic> _$VitalContextRangeToJson(VitalContextRange instance) =>
    <String, dynamic>{
      'high': instance.high,
      'low': instance.low,
      'source': instance.source,
      'vital': instance.vital,
    };

const _$VitalRangeSourceEnumMap = {
  VitalRangeSource.platform: 'platform',
  VitalRangeSource.clinic: 'clinic',
  VitalRangeSource.pendingReview: 'pending_review',
  VitalRangeSource.notClassified: 'not_classified',
};

const _$RangedVitalEnumMap = {
  RangedVital.systolic: 'systolic',
  RangedVital.diastolic: 'diastolic',
  RangedVital.pulse: 'pulse',
  RangedVital.temperature: 'temperature',
  RangedVital.spo2: 'spo2',
  RangedVital.bmi: 'bmi',
};
