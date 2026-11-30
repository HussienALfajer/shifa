// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'preview_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PreviewAppointment _$PreviewAppointmentFromJson(Map<String, dynamic> json) =>
    PreviewAppointment(
      appointmentId: json['appointmentId'] as String,
      number: (json['number'] as num?)?.toInt(),
      patient: PreviewAppointmentPatient.fromJson(
        json['patient'] as Map<String, dynamic>,
      ),
      start: DateTime.parse(json['start'] as String),
      type: PreviewAppointmentType.fromJson(
        json['type'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$PreviewAppointmentToJson(PreviewAppointment instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'number': instance.number,
      'patient': instance.patient,
      'start': instance.start.toIso8601String(),
      'type': instance.type,
    };
