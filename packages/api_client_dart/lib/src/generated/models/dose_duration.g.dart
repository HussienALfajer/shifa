// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dose_duration.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DoseDuration _$DoseDurationFromJson(Map<String, dynamic> json) => DoseDuration(
  count: (json['count'] as num?)?.toInt(),
  unit: $enumDecode(_$DoseDurationUnitEnumMap, json['unit']),
);

Map<String, dynamic> _$DoseDurationToJson(DoseDuration instance) =>
    <String, dynamic>{'count': instance.count, 'unit': instance.unit};

const _$DoseDurationUnitEnumMap = {
  DoseDurationUnit.day: 'day',
  DoseDurationUnit.week: 'week',
  DoseDurationUnit.month: 'month',
  DoseDurationUnit.ongoing: 'ongoing',
};
