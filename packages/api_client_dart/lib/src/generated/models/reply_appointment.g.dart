// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reply_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReplyAppointment _$ReplyAppointmentFromJson(Map<String, dynamic> json) =>
    ReplyAppointment(
      doctorName: json['doctorName'] as String?,
      id: json['id'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
      state: $enumDecode(_$AppointmentStatusEnumMap, json['state']),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$ReplyAppointmentToJson(ReplyAppointment instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'id': instance.id,
      'startsAt': instance.startsAt.toIso8601String(),
      'state': instance.state,
      'updatedAt': instance.updatedAt.toIso8601String(),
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
