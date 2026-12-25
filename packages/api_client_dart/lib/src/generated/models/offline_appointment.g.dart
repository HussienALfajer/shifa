// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_appointment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineAppointment _$OfflineAppointmentFromJson(Map<String, dynamic> json) =>
    OfflineAppointment(
      approval: json['approval'] == null
          ? null
          : WaitingApproval.fromJson(json['approval'] as Map<String, dynamic>),
      endsAt: DateTime.parse(json['endsAt'] as String),
      id: json['id'] as String,
      memberId: json['memberId'] as String,
      patientId: json['patientId'] as String,
      queueId: json['queueId'] as String?,
      roomId: json['roomId'] as String?,
      source: $enumDecode(_$AppointmentSourceEnumMap, json['source']),
      startsAt: DateTime.parse(json['startsAt'] as String),
      status: $enumDecode(_$AppointmentStatusEnumMap, json['status']),
      ticketNumber: (json['ticketNumber'] as num?)?.toInt(),
      typeId: json['typeId'] as String,
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$OfflineAppointmentToJson(OfflineAppointment instance) =>
    <String, dynamic>{
      'approval': instance.approval,
      'endsAt': instance.endsAt.toIso8601String(),
      'id': instance.id,
      'memberId': instance.memberId,
      'patientId': instance.patientId,
      'queueId': instance.queueId,
      'roomId': instance.roomId,
      'source': instance.source,
      'startsAt': instance.startsAt.toIso8601String(),
      'status': instance.status,
      'ticketNumber': instance.ticketNumber,
      'typeId': instance.typeId,
      'updatedAt': instance.updatedAt.toIso8601String(),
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
