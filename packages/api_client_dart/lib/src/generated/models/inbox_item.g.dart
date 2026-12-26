// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'inbox_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InboxItem _$InboxItemFromJson(Map<String, dynamic> json) => InboxItem(
  also: (json['also'] as List<dynamic>)
      .map((e) => $enumDecode(_$InboxAlsoEnumMap, e))
      .toList(),
  at: DateTime.parse(json['at'] as String),
  clinicName: json['clinicName'] as String?,
  event: $enumDecode(_$InboxEventEnumMap, json['event']),
  id: json['id'] as String,
  personId: json['personId'] as String?,
  readAt: json['readAt'] == null
      ? null
      : DateTime.parse(json['readAt'] as String),
  subject: json['subject'] == null
      ? null
      : InboxSubject.fromJson(json['subject'] as Map<String, dynamic>),
  target: json['target'] == null
      ? null
      : InboxTarget.fromJson(json['target'] as Map<String, dynamic>),
);

Map<String, dynamic> _$InboxItemToJson(InboxItem instance) => <String, dynamic>{
  'also': instance.also,
  'at': instance.at.toIso8601String(),
  'clinicName': instance.clinicName,
  'event': instance.event,
  'id': instance.id,
  'personId': instance.personId,
  'readAt': instance.readAt?.toIso8601String(),
  'subject': instance.subject,
  'target': instance.target,
};

const _$InboxAlsoEnumMap = {InboxAlso.whatsapp: 'whatsapp'};

const _$InboxEventEnumMap = {
  InboxEvent.booked: 'booked',
  InboxEvent.moved: 'moved',
  InboxEvent.cancelled: 'cancelled',
  InboxEvent.reminder: 'reminder',
  InboxEvent.reminderSoon: 'reminder_soon',
  InboxEvent.delay: 'delay',
  InboxEvent.delayCleared: 'delay_cleared',
  InboxEvent.followUp: 'follow_up',
  InboxEvent.installment: 'installment',
  InboxEvent.requestAccepted: 'request_accepted',
  InboxEvent.requestDeclined: 'request_declined',
  InboxEvent.requestUnanswered: 'request_unanswered',
  InboxEvent.turnNear: 'turn_near',
  InboxEvent.turnCalled: 'turn_called',
  InboxEvent.turnBack: 'turn_back',
  InboxEvent.leaveNow: 'leave_now',
  InboxEvent.paperReady: 'paper_ready',
  InboxEvent.accessChanged: 'access_changed',
  InboxEvent.chartPhoneChanged: 'chart_phone_changed',
  InboxEvent.newDevice: 'new_device',
  InboxEvent.openingAsked: 'opening_asked',
  InboxEvent.deletionAsked: 'deletion_asked',
};
