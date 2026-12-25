// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarCard _$CalendarCardFromJson(Map<String, dynamic> json) => CalendarCard(
  approval: json['approval'] == null
      ? null
      : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
  branchId: json['branchId'] as String,
  confirmedVia: $enumDecodeNullable(
    _$ConfirmedViaEnumMap,
    json['confirmedVia'],
  ),
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  end: DateTime.parse(json['end'] as String),
  id: json['id'] as String,
  overbooked: json['overbooked'] as bool,
  patient: CalendarPatient.fromJson(json['patient'] as Map<String, dynamic>),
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
  similar: json['similar'] as bool?,
);

Map<String, dynamic> _$CalendarCardToJson(CalendarCard instance) =>
    <String, dynamic>{
      'approval': instance.approval,
      'branchId': instance.branchId,
      'confirmedVia': instance.confirmedVia,
      'doctor': instance.doctor,
      'end': instance.end.toIso8601String(),
      'id': instance.id,
      'overbooked': instance.overbooked,
      'patient': instance.patient,
      'queue': instance.queue,
      'reply': instance.reply,
      'room': instance.room,
      'similar': ?instance.similar,
      'source': instance.source,
      'start': instance.start.toIso8601String(),
      'status': instance.status,
      'type': instance.type,
      'updatedAt': instance.updatedAt.toIso8601String(),
    };

const _$ConfirmedViaEnumMap = {
  ConfirmedVia.phone: 'phone',
  ConfirmedVia.whatsapp: 'whatsapp',
  ConfirmedVia.inPerson: 'in_person',
  ConfirmedVia.patient: 'patient',
};

const _$AppointmentReplyEnumMap = {
  AppointmentReply.cancelRequested: 'cancel_requested',
  AppointmentReply.unclear: 'unclear',
};

const _$AppointmentSourceEnumMap = {
  AppointmentSource.phone: 'phone',
  AppointmentSource.inPerson: 'in_person',
  AppointmentSource.walkIn: 'walk_in',
  AppointmentSource.web: 'web',
  AppointmentSource.app: 'app',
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
