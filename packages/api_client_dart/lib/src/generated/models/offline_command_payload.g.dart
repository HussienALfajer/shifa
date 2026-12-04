// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_command_payload.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommandPayload _$OfflineCommandPayloadFromJson(
  Map<String, dynamic> json,
) => OfflineCommandPayload(
  afterAppointmentId: json['afterAppointmentId'] as String?,
  appointmentId: json['appointmentId'] as String?,
  branchId: json['branchId'] as String?,
  doctorMemberId: json['doctorMemberId'] as String?,
  doneAppointmentId: json['doneAppointmentId'] as String?,
  minutes: (json['minutes'] as num?)?.toInt(),
  patient: json['patient'] == null
      ? null
      : CreatePatientRequest.fromJson(json['patient'] as Map<String, dynamic>),
  patientRef: json['patientRef'] as String?,
  provisionalFileNumber: (json['provisionalFileNumber'] as num?)?.toInt(),
  provisionalTicketNumber: (json['provisionalTicketNumber'] as num?)?.toInt(),
  provisionalToken: json['provisionalToken'] as String?,
  queueId: json['queueId'] as String?,
  reason: json['reason'] as String?,
  roomId: json['roomId'] as String?,
  started: json['started'] as bool?,
  to: $enumDecodeNullable(_$QueueMoveToEnumMap, json['to']),
  typeId: json['typeId'] as String?,
);

Map<String, dynamic> _$OfflineCommandPayloadToJson(
  OfflineCommandPayload instance,
) => <String, dynamic>{
  'afterAppointmentId': ?instance.afterAppointmentId,
  'appointmentId': ?instance.appointmentId,
  'branchId': ?instance.branchId,
  'doctorMemberId': ?instance.doctorMemberId,
  'doneAppointmentId': ?instance.doneAppointmentId,
  'minutes': ?instance.minutes,
  'patient': ?instance.patient,
  'patientRef': ?instance.patientRef,
  'provisionalFileNumber': ?instance.provisionalFileNumber,
  'provisionalTicketNumber': ?instance.provisionalTicketNumber,
  'provisionalToken': ?instance.provisionalToken,
  'queueId': ?instance.queueId,
  'reason': ?instance.reason,
  'roomId': ?instance.roomId,
  'started': ?instance.started,
  'to': ?instance.to,
  'typeId': ?instance.typeId,
};

const _$QueueMoveToEnumMap = {
  QueueMoveTo.up: 'up',
  QueueMoveTo.down: 'down',
  QueueMoveTo.skip: 'skip',
  QueueMoveTo.after: 'after',
};
