// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'vital_values_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VitalValuesInput _$VitalValuesInputFromJson(Map<String, dynamic> json) =>
    VitalValuesInput(
      diastolic: json['diastolic'] as String?,
      height: json['height'] as String?,
      pulse: json['pulse'] as String?,
      spo2: json['spo2'] as String?,
      systolic: json['systolic'] as String?,
      temperature: json['temperature'] as String?,
      weight: json['weight'] as String?,
    );

Map<String, dynamic> _$VitalValuesInputToJson(VitalValuesInput instance) =>
    <String, dynamic>{
      'diastolic': ?instance.diastolic,
      'height': ?instance.height,
      'pulse': ?instance.pulse,
      'spo2': ?instance.spo2,
      'systolic': ?instance.systolic,
      'temperature': ?instance.temperature,
      'weight': ?instance.weight,
    };
