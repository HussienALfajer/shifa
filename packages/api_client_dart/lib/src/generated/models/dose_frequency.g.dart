// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dose_frequency.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoseFrequency _$DoseFrequencyFromJson(Map<String, dynamic> json) =>
    DoseFrequency(
      kind: $enumDecode(_$DoseFrequencyKindEnumMap, json['kind']),
      value: (json['value'] as num?)?.toInt(),
    );

Map<String, dynamic> _$DoseFrequencyToJson(DoseFrequency instance) =>
    <String, dynamic>{'kind': instance.kind, 'value': instance.value};

const _$DoseFrequencyKindEnumMap = {
  DoseFrequencyKind.perDay: 'perDay',
  DoseFrequencyKind.everyHours: 'everyHours',
  DoseFrequencyKind.once: 'once',
};
