// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_detail.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentDetail _$AppointmentDetailFromJson(
  Map<String, dynamic> json,
) => AppointmentDetail(
  allowed: AppointmentAllowed.fromJson(json['allowed'] as Map<String, dynamic>),
  branchId: json['branchId'] as String,
  cancelReason: $enumDecodeNullable(
    _$CancelReasonEnumMap,
    json['cancelReason'],
  ),
  cancelledAt: json['cancelledAt'] == null
      ? null
      : DateTime.parse(json['cancelledAt'] as String),
  cancelledByName: json['cancelledByName'] as String?,
  clinicPhone: json['clinicPhone'] as String?,
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  end: DateTime.parse(json['end'] as String),
  history: (json['history'] as List<dynamic>)
      .map((e) => AppointmentHistoryEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  note: json['note'] as String?,
  overbooked: json['overbooked'] as bool,
  patient: AppointmentDetailPatient.fromJson(
    json['patient'] as Map<String, dynamic>,
  ),
  queue: json['queue'] == null
      ? null
      : AppointmentQueue.fromJson(json['queue'] as Map<String, dynamic>),
  room: json['room'] == null
      ? null
      : AppointmentRoom.fromJson(json['room'] as Map<String, dynamic>),
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  start: DateTime.parse(json['start'] as String),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  type: AppointmentTypeRef.fromJson(json['type'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$AppointmentDetailToJson(AppointmentDetail instance) =>
    <String, dynamic>{
      'allowed': instance.allowed,
      'branchId': instance.branchId,
      'cancelReason': instance.cancelReason,
      'cancelledAt': instance.cancelledAt?.toIso8601String(),
      'cancelledByName': instance.cancelledByName,
      'clinicPhone': instance.clinicPhone,
      'doctor': instance.doctor,
      'end': instance.end.toIso8601String(),
      'history': instance.history,
      'id': instance.id,
      'note': instance.note,
      'overbooked': instance.overbooked,
      'patient': instance.patient,
      'queue': instance.queue,
      'room': instance.room,
      'source': instance.source,
      'start': instance.start.toIso8601String(),
      'status': instance.status,
      'type': instance.type,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$CancelReasonEnumMap = {
  CancelReason.patientRequest: 'patient_request',
  CancelReason.clinic: 'clinic',
  CancelReason.doctorLeave: 'doctor_leave',
  CancelReason.other: 'other',
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
};

const _$AppointmentStatusEnumMap = {
  AppointmentStatus.booked: 'booked',
  AppointmentStatus.confirmed: 'confirmed',
  AppointmentStatus.cancelled: 'cancelled',
};
