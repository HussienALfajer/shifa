// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_appointment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreateAppointmentRequest _$CreateAppointmentRequestFromJson(
  Map<String, dynamic> json,
) => CreateAppointmentRequest(
  branchId: json['branchId'] as String,
  doctorId: json['doctorId'] as String,
  id: json['id'] as String,
  note: json['note'] as String?,
  overbook: json['overbook'] as bool,
  patientId: json['patientId'] as String,
  queue: json['queue'] == null
      ? null
      : QueueChoice.fromJson(json['queue'] as Map<String, dynamic>),
  roomId: json['roomId'] as String?,
  source: $enumDecode(_$BookingSourceEnumMap, json['source']),
  start: json['start'] == null ? null : DateTime.parse(json['start'] as String),
  typeId: json['typeId'] as String,
  durationMinutes: (json['durationMinutes'] as num?)?.toInt(),
  followUpOfVisitId: json['followUpOfVisitId'] as String?,
  planItemIds: (json['planItemIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$CreateAppointmentRequestToJson(
  CreateAppointmentRequest instance,
) => <String, dynamic>{
  'branchId': instance.branchId,
  'doctorId': instance.doctorId,
  'durationMinutes': ?instance.durationMinutes,
  'followUpOfVisitId': ?instance.followUpOfVisitId,
  'id': instance.id,
  'note': instance.note,
  'overbook': instance.overbook,
  'patientId': instance.patientId,
  'planItemIds': ?instance.planItemIds,
  'queue': instance.queue,
  'roomId': instance.roomId,
  'source': instance.source,
  'start': instance.start?.toIso8601String(),
  'typeId': instance.typeId,
};

const _$BookingSourceEnumMap = {
  BookingSource.phone: 'phone',
  BookingSource.inPerson: 'in_person',
};
