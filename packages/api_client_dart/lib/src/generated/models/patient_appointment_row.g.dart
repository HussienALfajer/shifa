// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_appointment_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientAppointmentRow _$PatientAppointmentRowFromJson(
  Map<String, dynamic> json,
) => PatientAppointmentRow(
  appointment: json['appointment'] == null
      ? null
      : AppointmentCard.fromJson(json['appointment'] as Map<String, dynamic>),
  branchName: json['branchName'] as String?,
  cancelReason: $enumDecodeNullable(
    _$CancelReasonEnumMap,
    json['cancelReason'],
  ),
  doctorName: json['doctorName'] as String,
  past: json['past'] as bool,
  readOnly: json['readOnly'] as bool,
  restricted: json['restricted'] as bool,
  start: DateTime.parse(json['start'] as String),
);

Map<String, dynamic> _$PatientAppointmentRowToJson(
  PatientAppointmentRow instance,
) => <String, dynamic>{
  'appointment': instance.appointment,
  'branchName': instance.branchName,
  'cancelReason': instance.cancelReason,
  'doctorName': instance.doctorName,
  'past': instance.past,
  'readOnly': instance.readOnly,
  'restricted': instance.restricted,
  'start': instance.start.toIso8601String(),
};

const _$CancelReasonEnumMap = {
  CancelReason.patientRequest: 'patient_request',
  CancelReason.clinic: 'clinic',
  CancelReason.doctorLeave: 'doctor_leave',
  CancelReason.other: 'other',
};
