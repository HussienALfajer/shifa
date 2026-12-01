// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_history_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentHistoryEntry _$AppointmentHistoryEntryFromJson(
  Map<String, dynamic> json,
) => AppointmentHistoryEntry(
  action: $enumDecode(_$AppointmentActionEnumMap, json['action']),
  actorName: json['actorName'] as String?,
  at: DateTime.parse(json['at'] as String),
  channel: $enumDecodeNullable(_$ConfirmChannelEnumMap, json['channel']),
  from: json['from'] == null ? null : DateTime.parse(json['from'] as String),
  fromQueueNumber: (json['fromQueueNumber'] as num?)?.toInt(),
  queueNumber: (json['queueNumber'] as num?)?.toInt(),
  reason: $enumDecodeNullable(_$CancelReasonEnumMap, json['reason']),
);

Map<String, dynamic> _$AppointmentHistoryEntryToJson(
  AppointmentHistoryEntry instance,
) => <String, dynamic>{
  'action': instance.action,
  'actorName': instance.actorName,
  'at': instance.at.toIso8601String(),
  'channel': instance.channel,
  'from': instance.from?.toIso8601String(),
  'fromQueueNumber': instance.fromQueueNumber,
  'queueNumber': instance.queueNumber,
  'reason': instance.reason,
};

const _$AppointmentActionEnumMap = {
  AppointmentAction.created: 'created',
  AppointmentAction.overbooked: 'overbooked',
  AppointmentAction.rescheduled: 'rescheduled',
  AppointmentAction.confirmed: 'confirmed',
  AppointmentAction.cancelled: 'cancelled',
  AppointmentAction.movedChart: 'moved_chart',
};

const _$ConfirmChannelEnumMap = {
  ConfirmChannel.phone: 'phone',
  ConfirmChannel.whatsapp: 'whatsapp',
  ConfirmChannel.inPerson: 'in_person',
};

const _$CancelReasonEnumMap = {
  CancelReason.patientRequest: 'patient_request',
  CancelReason.clinic: 'clinic',
  CancelReason.doctorLeave: 'doctor_leave',
  CancelReason.other: 'other',
};
