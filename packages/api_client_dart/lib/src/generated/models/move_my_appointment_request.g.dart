// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'move_my_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MoveMyAppointmentRequest _$MoveMyAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => MoveMyAppointmentRequest(
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  id: json['id'] as String,
  startsAt: DateTime.parse(json['startsAt'] as String),
);

Map<String, dynamic> _$MoveMyAppointmentRequestToJson(
  MoveMyAppointmentRequest instance,
) => <String, dynamic>{
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'id': instance.id,
  'startsAt': instance.startsAt.toIso8601String(),
};
