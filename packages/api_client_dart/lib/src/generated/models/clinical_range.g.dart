// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_range.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalRange _$ClinicalRangeFromJson(Map<String, dynamic> json) =>
    ClinicalRange(
      band: $enumDecode(_$AgeBandEnumMap, json['band']),
      high: json['high'] as String?,
      low: json['low'] as String?,
      setByName: json['setByName'] as String?,
      setOn: json['setOn'] == null
          ? null
          : DateTime.parse(json['setOn'] as String),
      source: $enumDecode(_$VitalRangeSourceEnumMap, json['source']),
      vital: $enumDecode(_$RangedVitalEnumMap, json['vital']),
    );

Map<String, dynamic> _$ClinicalRangeToJson(ClinicalRange instance) =>
    <String, dynamic>{
      'band': instance.band,
      'high': instance.high,
      'low': instance.low,
      'setByName': instance.setByName,
      'setOn': instance.setOn?.toIso8601String(),
      'source': instance.source,
      'vital': instance.vital,
    };

const _$AgeBandEnumMap = {
  AgeBand.infant: 'infant',
  AgeBand.child: 'child',
  AgeBand.adult: 'adult',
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
