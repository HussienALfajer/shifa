// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dose.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Dose _$DoseFromJson(Map<String, dynamic> json) => Dose(
  amount: json['amount'] as String?,
  asNeeded: json['asNeeded'] as bool,
  duration: json['duration'] == null
      ? null
      : DoseDuration.fromJson(json['duration'] as Map<String, dynamic>),
  frequency: json['frequency'] == null
      ? null
      : DoseFrequency.fromJson(json['frequency'] as Map<String, dynamic>),
  timing: $enumDecodeNullable(_$DoseTimingEnumMap, json['timing']),
  unit: $enumDecodeNullable(_$DoseUnitEnumMap, json['unit']),
);

Map<String, dynamic> _$DoseToJson(Dose instance) => <String, dynamic>{
  'amount': instance.amount,
  'asNeeded': instance.asNeeded,
  'duration': instance.duration,
  'frequency': instance.frequency,
  'timing': instance.timing,
  'unit': instance.unit,
};

const _$DoseTimingEnumMap = {
  DoseTiming.before: 'before',
  DoseTiming.valueWith: 'with',
  DoseTiming.after: 'after',
  DoseTiming.bedtime: 'bedtime',
  DoseTiming.none: 'none',
};

const _$DoseUnitEnumMap = {
  DoseUnit.tablet: 'tablet',
  DoseUnit.capsule: 'capsule',
  DoseUnit.ml: 'ml',
  DoseUnit.drop: 'drop',
  DoseUnit.puff: 'puff',
  DoseUnit.spray: 'spray',
  DoseUnit.sachet: 'sachet',
  DoseUnit.suppository: 'suppository',
  DoseUnit.application: 'application',
  DoseUnit.injection: 'injection',
  DoseUnit.mg: 'mg',
  DoseUnit.iu: 'iu',
};
