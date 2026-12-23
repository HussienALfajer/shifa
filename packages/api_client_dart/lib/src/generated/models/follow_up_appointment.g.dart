// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'follow_up_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FollowUpAppointment _$FollowUpAppointmentFromJson(Map<String, dynamic> json) =>
    FollowUpAppointment(
      id: json['id'] as String,
      startsAt: DateTime.parse(json['startsAt'] as String),
      state: $enumDecode(_$AppointmentStatusEnumMap, json['state']),
    );

Map<String, dynamic> _$FollowUpAppointmentToJson(
  FollowUpAppointment instance,
) => <String, dynamic>{
  'id': instance.id,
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
