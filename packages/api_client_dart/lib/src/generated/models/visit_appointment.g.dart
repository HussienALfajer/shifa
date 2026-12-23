// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitAppointment _$VisitAppointmentFromJson(Map<String, dynamic> json) =>
    VisitAppointment(
      id: json['id'] as String,
      inRoomSince: json['inRoomSince'] == null
          ? null
          : DateTime.parse(json['inRoomSince'] as String),
      queueNumber: (json['queueNumber'] as num?)?.toInt(),
      startsAt: DateTime.parse(json['startsAt'] as String),
      state: $enumDecode(_$AppointmentStatusEnumMap, json['state']),
    );

Map<String, dynamic> _$VisitAppointmentToJson(VisitAppointment instance) =>
    <String, dynamic>{
      'id': instance.id,
      'inRoomSince': instance.inRoomSince?.toIso8601String(),
      'queueNumber': instance.queueNumber,
      'startsAt': instance.startsAt.toIso8601String(),
      'state': instance.state,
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
