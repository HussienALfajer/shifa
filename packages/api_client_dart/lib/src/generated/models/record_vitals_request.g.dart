// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'record_vitals_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RecordVitalsRequest _$RecordVitalsRequestFromJson(Map<String, dynamic> json) =>
    RecordVitalsRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      patientId: json['patientId'] as String,
      takenAt: DateTime.parse(json['takenAt'] as String),
      values: VitalValuesInput.fromJson(json['values'] as Map<String, dynamic>),
      appointmentId: json['appointmentId'] as String?,
      visitId: json['visitId'] as String?,
    );

Map<String, dynamic> _$RecordVitalsRequestToJson(
  RecordVitalsRequest instance,
) => <String, dynamic>{
  'appointmentId': ?instance.appointmentId,
  'commandId': instance.commandId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'patientId': instance.patientId,
  'takenAt': instance.takenAt.toIso8601String(),
  'values': instance.values,
  'visitId': ?instance.visitId,
};
