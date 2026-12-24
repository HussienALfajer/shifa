// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancelled_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelledAppointment _$CancelledAppointmentFromJson(
  Map<String, dynamic> json,
) => CancelledAppointment(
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
  confirmedVia: $enumDecodeNullable(
    _$ConfirmedViaEnumMap,
    json['confirmedVia'],
  ),
  dayRefusal: $enumDecodeNullable(_$QueueDayRefusalEnumMap, json['dayRefusal']),
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  end: DateTime.parse(json['end'] as String),
  freed: json['freed'] == null
      ? null
      : FreedPlace.fromJson(json['freed'] as Map<String, dynamic>),
  history: (json['history'] as List<dynamic>)
      .map((e) => AppointmentHistoryEntry.fromJson(e as Map<String, dynamic>))
      .toList(),
  id: json['id'] as String,
  lateArrival: json['lateArrival'] == null
      ? null
      : LateArrival.fromJson(json['lateArrival'] as Map<String, dynamic>),
  note: json['note'] as String?,
  overbooked: json['overbooked'] as bool,
  patient: AppointmentDetailPatient.fromJson(
    json['patient'] as Map<String, dynamic>,
  ),
  queue: json['queue'] == null
      ? null
      : AppointmentQueue.fromJson(json['queue'] as Map<String, dynamic>),
  reply: $enumDecodeNullable(_$AppointmentReplyEnumMap, json['reply']),
  room: json['room'] == null
      ? null
      : AppointmentRoom.fromJson(json['room'] as Map<String, dynamic>),
  source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
  start: DateTime.parse(json['start'] as String),
  status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
  type: AppointmentTypeRef.fromJson(json['type'] as Map<String, dynamic>),
  updatedAt: DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$CancelledAppointmentToJson(
  CancelledAppointment instance,
) => <String, dynamic>{
  'allowed': instance.allowed,
  'branchId': instance.branchId,
  'cancelReason': instance.cancelReason,
  'cancelledAt': instance.cancelledAt?.toIso8601String(),
  'cancelledByName': instance.cancelledByName,
  'clinicPhone': instance.clinicPhone,
  'confirmedVia': instance.confirmedVia,
  'dayRefusal': instance.dayRefusal,
  'doctor': instance.doctor,
  'end': instance.end.toIso8601String(),
  'freed': instance.freed,
  'history': instance.history,
  'id': instance.id,
  'lateArrival': instance.lateArrival,
  'note': instance.note,
  'overbooked': instance.overbooked,
  'patient': instance.patient,
  'queue': instance.queue,
  'reply': instance.reply,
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

const _$ConfirmedViaEnumMap = {
  ConfirmedVia.phone: 'phone',
  ConfirmedVia.whatsapp: 'whatsapp',
  ConfirmedVia.inPerson: 'in_person',
  ConfirmedVia.patient: 'patient',
};

const _$QueueDayRefusalEnumMap = {
  QueueDayRefusal.notToday: 'not_today',
  QueueDayRefusal.outsideArrivalWindow: 'outside_arrival_window',
};

const _$AppointmentReplyEnumMap = {
  AppointmentReply.cancelRequested: 'cancel_requested',
  AppointmentReply.unclear: 'unclear',
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
  AppointmentSource.walkIn: 'walk_in',
};

const _$AppointmentStatusEnumMap = {
  AppointmentStatus.booked: 'booked',
  AppointmentStatus.confirmed: 'confirmed',
  AppointmentStatus.waiting: 'waiting',
  AppointmentStatus.inRoom: 'in_room',
  AppointmentStatus.done: 'done',
  AppointmentStatus.noShow: 'no_show',
  AppointmentStatus.cancelled: 'cancelled',
};
