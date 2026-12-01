// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancel_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelAppointmentRequest _$CancelAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => CancelAppointmentRequest(
  expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
  reason: $enumDecode(_$CancelReasonEnumMap, json['reason']),
);

Map<String, dynamic> _$CancelAppointmentRequestToJson(
  CancelAppointmentRequest instance,
) => <String, dynamic>{
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
  'reason': instance.reason,
};

const _$CancelReasonEnumMap = {
  CancelReason.patientRequest: 'patient_request',
  CancelReason.clinic: 'clinic',
  CancelReason.doctorLeave: 'doctor_leave',
  CancelReason.other: 'other',
};
