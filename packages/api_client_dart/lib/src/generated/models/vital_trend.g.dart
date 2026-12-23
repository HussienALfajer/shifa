// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_trend.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalTrend _$VitalTrendFromJson(Map<String, dynamic> json) => VitalTrend(
  high: json['high'] as String?,
  low: json['low'] as String?,
  points: (json['points'] as List<dynamic>)
      .map((e) => VitalTrendPoint.fromJson(e as Map<String, dynamic>))
      .toList(),
  vital: $enumDecode(_$TrendVitalEnumMap, json['vital']),
);

Map<String, dynamic> _$VitalTrendToJson(VitalTrend instance) =>
    <String, dynamic>{
      'high': instance.high,
      'low': instance.low,
      'points': instance.points,
      'vital': instance.vital,
    };

const _$TrendVitalEnumMap = {
  TrendVital.systolic: 'systolic',
  TrendVital.diastolic: 'diastolic',
  TrendVital.pulse: 'pulse',
  TrendVital.temperature: 'temperature',
  TrendVital.spo2: 'spo2',
  TrendVital.weight: 'weight',
  TrendVital.height: 'height',
  TrendVital.bmi: 'bmi',
};
