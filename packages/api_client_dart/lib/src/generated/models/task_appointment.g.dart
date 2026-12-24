// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskAppointment _$TaskAppointmentFromJson(Map<String, dynamic> json) =>
    TaskAppointment(
      doctorName: json['doctorName'] as String?,
      id: json['id'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
    );

Map<String, dynamic> _$TaskAppointmentToJson(TaskAppointment instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'id': instance.id,
      'startsAt': instance.startsAt.toIso8601String(),
    };
