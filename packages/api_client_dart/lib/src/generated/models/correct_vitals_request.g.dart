// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'correct_vitals_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CorrectVitalsRequest _$CorrectVitalsRequestFromJson(
  Map<String, dynamic> json,
) => CorrectVitalsRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  takenAt: DateTime.parse(json['takenAt'] as String),
  values: VitalValuesInput.fromJson(json['values'] as Map<String, dynamic>),
);

Map<String, dynamic> _$CorrectVitalsRequestToJson(
  CorrectVitalsRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'takenAt': instance.takenAt.toIso8601String(),
  'values': instance.values,
};
