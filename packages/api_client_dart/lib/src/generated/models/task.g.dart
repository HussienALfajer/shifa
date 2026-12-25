// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Task _$TaskFromJson(Map<String, dynamic> json) => Task(
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$TaskActionEnumMap, e))
      .toList(),
  appointment: json['appointment'] == null
      ? null
      : TaskAppointment.fromJson(json['appointment'] as Map<String, dynamic>),
  callOnly: json['callOnly'] as bool,
  closesAt: DateTime.parse(json['closesAt'] as String),
  dueDate: json['dueDate'] as String?,
  event: $enumDecode(_$MessageEventEnumMap, json['event']),
  id: json['id'] as String,
  patient: TaskPatient.fromJson(json['patient'] as Map<String, dynamic>),
  phone: json['phone'] as String?,
  reason: $enumDecode(_$TaskReasonKeyEnumMap, json['reason']),
  taken: json['taken'] == null
      ? null
      : TaskHolder.fromJson(json['taken'] as Map<String, dynamic>),
  text: json['text'] as String?,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$TaskToJson(Task instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'appointment': instance.appointment,
  'callOnly': instance.callOnly,
  'closesAt': instance.closesAt.toIso8601String(),
  'dueDate': instance.dueDate,
  'event': instance.event,
  'id': instance.id,
  'patient': instance.patient,
  'phone': instance.phone,
  'reason': instance.reason,
  'taken': instance.taken,
  'text': instance.text,
  'version': instance.version,
};

const _$TaskActionEnumMap = {
  TaskAction.open: 'open',
  TaskAction.done: 'done',
  TaskAction.dismiss: 'dismiss',
  TaskAction.takeOver: 'take_over',
  TaskAction.reopen: 'reopen',
};

const _$MessageEventEnumMap = {
  MessageEvent.booked: 'booked',
  MessageEvent.moved: 'moved',
  MessageEvent.cancelled: 'cancelled',
  MessageEvent.reminder: 'reminder',
  MessageEvent.reminderSoon: 'reminder_soon',
  MessageEvent.delay: 'delay',
  MessageEvent.delayCleared: 'delay_cleared',
  MessageEvent.followUp: 'follow_up',
  MessageEvent.installment: 'installment',
  MessageEvent.requestAccepted: 'request_accepted',
  MessageEvent.requestDeclined: 'request_declined',
  MessageEvent.requestUnanswered: 'request_unanswered',
};

const _$TaskReasonKeyEnumMap = {
  TaskReasonKey.noOptIn: 'no_opt_in',
  TaskReasonKey.optedOut: 'opted_out',
  TaskReasonKey.failed: 'failed',
  TaskReasonKey.maybeSent: 'maybe_sent',
  TaskReasonKey.whatsappStopped: 'whatsapp_stopped',
  TaskReasonKey.tooLate: 'too_late',
  TaskReasonKey.noReply: 'no_reply',
};
