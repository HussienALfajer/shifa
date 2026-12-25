// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_history_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentHistoryEntry _$AppointmentHistoryEntryFromJson(
  Map<String, dynamic> json,
) => AppointmentHistoryEntry(
  action: $enumDecode(_$AppointmentActionEnumMap, json['action']),
  actorKind: $enumDecode(_$HistoryActorKindEnumMap, json['actorKind']),
  actorName: json['actorName'] as String?,
  at: DateTime.parse(json['at'] as String),
  channel: $enumDecodeNullable(_$ConfirmChannelEnumMap, json['channel']),
  deviceLabel: json['deviceLabel'] as String?,
  deviceTime: json['deviceTime'] == null
      ? null
      : DateTime.parse(json['deviceTime'] as String),
  from: json['from'] == null ? null : DateTime.parse(json['from'] as String),
  fromQueueNumber: (json['fromQueueNumber'] as num?)?.toInt(),
  queueNumber: (json['queueNumber'] as num?)?.toInt(),
  reason: $enumDecodeNullable(_$AppointmentEndReasonEnumMap, json['reason']),
  source: $enumDecodeNullable(_$OnlineSourceEnumMap, json['source']),
  ticketNumber: (json['ticketNumber'] as num?)?.toInt(),
);

Map<String, dynamic> _$AppointmentHistoryEntryToJson(
  AppointmentHistoryEntry instance,
) => <String, dynamic>{
  'action': instance.action,
  'actorKind': instance.actorKind,
  'actorName': instance.actorName,
  'at': instance.at.toIso8601String(),
  'channel': instance.channel,
  'deviceLabel': instance.deviceLabel,
  'deviceTime': instance.deviceTime?.toIso8601String(),
  'from': instance.from?.toIso8601String(),
  'fromQueueNumber': instance.fromQueueNumber,
  'queueNumber': instance.queueNumber,
  'reason': instance.reason,
  'source': instance.source,
  'ticketNumber': instance.ticketNumber,
};

const _$AppointmentActionEnumMap = {
  AppointmentAction.created: 'created',
  AppointmentAction.overbooked: 'overbooked',
  AppointmentAction.rescheduled: 'rescheduled',
  AppointmentAction.confirmed: 'confirmed',
  AppointmentAction.cancelled: 'cancelled',
  AppointmentAction.movedChart: 'moved_chart',
  AppointmentAction.arrived: 'arrived',
  AppointmentAction.called: 'called',
  AppointmentAction.recalled: 'recalled',
  AppointmentAction.done: 'done',
  AppointmentAction.doneUndone: 'done_undone',
  AppointmentAction.backToWaiting: 'back_to_waiting',
  AppointmentAction.noShow: 'no_show',
  AppointmentAction.noShowUndone: 'no_show_undone',
  AppointmentAction.emergency: 'emergency',
  AppointmentAction.movedInQueue: 'moved_in_queue',
  AppointmentAction.cancelRequested: 'cancel_requested',
  AppointmentAction.requestKept: 'request_kept',
  AppointmentAction.unclearReply: 'unclear_reply',
  AppointmentAction.requestAccepted: 'request_accepted',
  AppointmentAction.moveRequested: 'move_requested',
  AppointmentAction.arrivalUndone: 'arrival_undone',
};

const _$HistoryActorKindEnumMap = {
  HistoryActorKind.member: 'member',
  HistoryActorKind.system: 'system',
  HistoryActorKind.patient: 'patient',
};

const _$ConfirmChannelEnumMap = {
  ConfirmChannel.phone: 'phone',
  ConfirmChannel.whatsapp: 'whatsapp',
  ConfirmChannel.inPerson: 'in_person',
};

const _$AppointmentEndReasonEnumMap = {
  AppointmentEndReason.patientRequest: 'patient_request',
  AppointmentEndReason.clinic: 'clinic',
  AppointmentEndReason.doctorLeave: 'doctor_leave',
  AppointmentEndReason.other: 'other',
  AppointmentEndReason.declined: 'declined',
  AppointmentEndReason.unanswered: 'unanswered',
  AppointmentEndReason.moveEnded: 'move_ended',
};

const _$OnlineSourceEnumMap = {
  OnlineSource.web: 'web',
  OnlineSource.app: 'app',
};
