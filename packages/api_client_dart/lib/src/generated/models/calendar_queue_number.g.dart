// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'calendar_queue_number.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CalendarQueueNumber _$CalendarQueueNumberFromJson(Map<String, dynamic> json) =>
    CalendarQueueNumber(
      appointmentId: json['appointmentId'] as String,
      approval: json['approval'] == null
          ? null
          : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
      arrivedAt: json['arrivedAt'] == null
          ? null
          : DateTime.parse(json['arrivedAt'] as String),
      expectedAt: DateTime.parse(json['expectedAt'] as String),
      number: (json['number'] as num).toInt(),
      overbooked: json['overbooked'] as bool,
      patientName: json['patientName'] as String,
      source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
      status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
      similar: json['similar'] as bool?,
    );

Map<String, dynamic> _$CalendarQueueNumberToJson(
  CalendarQueueNumber instance,
) => <String, dynamic>{
  'appointmentId': instance.appointmentId,
  'approval': instance.approval,
  'arrivedAt': instance.arrivedAt?.toIso8601String(),
  'expectedAt': instance.expectedAt.toIso8601String(),
  'number': instance.number,
  'overbooked': instance.overbooked,
  'patientName': instance.patientName,
  'similar': ?instance.similar,
  'source': instance.source,
  'status': instance.status,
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
