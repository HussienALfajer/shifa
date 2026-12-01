// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_last_past.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientLastPast _$PatientLastPastFromJson(Map<String, dynamic> json) =>
    PatientLastPast(
      doctorName: json['doctorName'] as String,
      start: DateTime.parse(json['start'] as String),
    );

Map<String, dynamic> _$PatientLastPastToJson(PatientLastPast instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'start': instance.start.toIso8601String(),
    };
