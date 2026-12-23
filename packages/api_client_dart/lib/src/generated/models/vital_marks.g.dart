// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_marks.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalMarks _$VitalMarksFromJson(Map<String, dynamic> json) => VitalMarks(
  bmi: $enumDecodeNullable(_$VitalMarkEnumMap, json['bmi']),
  diastolic: $enumDecodeNullable(_$VitalMarkEnumMap, json['diastolic']),
  pulse: $enumDecodeNullable(_$VitalMarkEnumMap, json['pulse']),
  spo2: $enumDecodeNullable(_$VitalMarkEnumMap, json['spo2']),
  systolic: $enumDecodeNullable(_$VitalMarkEnumMap, json['systolic']),
  temperature: $enumDecodeNullable(_$VitalMarkEnumMap, json['temperature']),
);

Map<String, dynamic> _$VitalMarksToJson(VitalMarks instance) =>
    <String, dynamic>{
      'bmi': instance.bmi,
      'diastolic': instance.diastolic,
      'pulse': instance.pulse,
      'spo2': instance.spo2,
      'systolic': instance.systolic,
      'temperature': instance.temperature,
    };

const _$VitalMarkEnumMap = {
  VitalMark.normal: 'normal',
  VitalMark.high: 'high',
  VitalMark.low: 'low',
  VitalMark.unclassified: 'unclassified',
};
