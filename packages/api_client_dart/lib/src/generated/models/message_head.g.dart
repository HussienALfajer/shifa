// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_head.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageHead _$MessageHeadFromJson(Map<String, dynamic> json) => MessageHead(
  appointmentId: json['appointmentId'] as String?,
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  channel: $enumDecodeNullable(_$MessageChannelNameEnumMap, json['channel']),
  dueAt: json['dueAt'] == null ? null : DateTime.parse(json['dueAt'] as String),
  dueDate: json['dueDate'] as String?,
  event: $enumDecode(_$MessageEventEnumMap, json['event']),
  id: json['id'] as String,
  reason: $enumDecodeNullable(_$MessageReasonEnumMap, json['reason']),
  state: $enumDecode(_$MessageStateEnumMap, json['state']),
  subjectAt: json['subjectAt'] == null
      ? null
      : DateTime.parse(json['subjectAt'] as String),
);

Map<String, dynamic> _$MessageHeadToJson(MessageHead instance) =>
    <String, dynamic>{
      'appointmentId': instance.appointmentId,
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'channel': instance.channel,
      'dueAt': instance.dueAt?.toIso8601String(),
      'dueDate': instance.dueDate,
      'event': instance.event,
      'id': instance.id,
      'reason': instance.reason,
      'state': instance.state,
      'subjectAt': instance.subjectAt?.toIso8601String(),
    };

const _$MessageChannelNameEnumMap = {
  MessageChannelName.inbox: 'inbox',
  MessageChannelName.push: 'push',
  MessageChannelName.whatsapp: 'whatsapp',
  MessageChannelName.manual: 'manual',
  MessageChannelName.call: 'call',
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

const _$MessageReasonEnumMap = {
  MessageReason.noOptIn: 'no_opt_in',
  MessageReason.optedOut: 'opted_out',
  MessageReason.failed: 'failed',
  MessageReason.maybeSent: 'maybe_sent',
  MessageReason.whatsappStopped: 'whatsapp_stopped',
  MessageReason.tooLate: 'too_late',
  MessageReason.noReply: 'no_reply',
  MessageReason.changed: 'changed',
  MessageReason.expired: 'expired',
  MessageReason.eventOff: 'event_off',
  MessageReason.replaced: 'replaced',
  MessageReason.settled: 'settled',
  MessageReason.clinicSuspended: 'clinic_suspended',
  MessageReason.toldAtBooking: 'told_at_booking',
  MessageReason.dismissed: 'dismissed',
};

const _$MessageStateEnumMap = {
  MessageState.waiting: 'waiting',
  MessageState.sent: 'sent',
  MessageState.delivered: 'delivered',
  MessageState.read: 'read',
  MessageState.failed: 'failed',
  MessageState.maybe: 'maybe',
  MessageState.dropped: 'dropped',
  MessageState.manual: 'manual',
  MessageState.called: 'called',
};
