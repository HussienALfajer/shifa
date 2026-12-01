// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_card.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentCard _$AppointmentCardFromJson(
  Map<String, dynamic> json,
) => AppointmentCard(
  branchId: json['branchId'] as String,
  doctor: AppointmentDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
  end: DateTime.parse(json['end'] as String),
  id: json['id'] as String,
  overbooked: json['overbooked'] as bool,
  patient: AppointmentPatient.fromJson(json['patient'] as Map<String, dynamic>),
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

Map<String, dynamic> _$AppointmentCardToJson(AppointmentCard instance) =>
    <String, dynamic>{
      'branchId': instance.branchId,
      'doctor': instance.doctor,
      'end': instance.end.toIso8601String(),
      'id': instance.id,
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
