// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'confirm_my_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConfirmMyAppointment _$ConfirmMyAppointmentFromJson(
  Map<String, dynamic> json,
) => ConfirmMyAppointment(
  commandId: json['commandId'] as String,
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  pressedAt: json['pressedAt'] == null
      ? null
      : DateTime.parse(json['pressedAt'] as String),
);

Map<String, dynamic> _$ConfirmMyAppointmentToJson(
  ConfirmMyAppointment instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'pressedAt': ?instance.pressedAt?.toIso8601String(),
};
