// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_trend_point.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalTrendPoint _$VitalTrendPointFromJson(Map<String, dynamic> json) =>
    VitalTrendPoint(
      mark: $enumDecodeNullable(_$VitalMarkEnumMap, json['mark']),
      takenAt: DateTime.parse(json['takenAt'] as String),
      value: json['value'] as String,
    );

Map<String, dynamic> _$VitalTrendPointToJson(VitalTrendPoint instance) =>
    <String, dynamic>{
      'mark': instance.mark,
      'takenAt': instance.takenAt.toIso8601String(),
      'value': instance.value,
    };

const _$VitalMarkEnumMap = {
  VitalMark.normal: 'normal',
  VitalMark.high: 'high',
  VitalMark.low: 'low',
  VitalMark.unclassified: 'unclassified',
};
