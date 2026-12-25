// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancel_my_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelMyAppointmentRequest _$CancelMyAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => CancelMyAppointmentRequest(
  commandId: json['commandId'] as String,
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
);

Map<String, dynamic> _$CancelMyAppointmentRequestToJson(
  CancelMyAppointmentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
};
