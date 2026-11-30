// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reschedule_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RescheduleAppointmentRequest _$RescheduleAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => RescheduleAppointmentRequest(
  doctorId: json['doctorId'] as String,
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  overbook: json['overbook'] as bool,
  queue: json['queue'] == null
      ? null
      : QueueChoice.fromJson(json['queue'] as Map<String, dynamic>),
  roomId: json['roomId'] as String?,
  start: json['start'] == null ? null : DateTime.parse(json['start'] as String),
  typeId: json['typeId'] as String,
);

Map<String, dynamic> _$RescheduleAppointmentRequestToJson(
  RescheduleAppointmentRequest instance,
) => <String, dynamic>{
  'doctorId': instance.doctorId,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'overbook': instance.overbook,
  'queue': instance.queue,
  'roomId': instance.roomId,
  'start': instance.start?.toIso8601String(),
  'typeId': instance.typeId,
};
