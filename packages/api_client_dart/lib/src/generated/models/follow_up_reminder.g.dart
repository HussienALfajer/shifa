// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'follow_up_reminder.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FollowUpReminder _$FollowUpReminderFromJson(Map<String, dynamic> json) =>
    FollowUpReminder(
      at: DateTime.parse(json['at'] as String),
      state: $enumDecode(_$MessageStateEnumMap, json['state']),
    );

Map<String, dynamic> _$FollowUpReminderToJson(FollowUpReminder instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'state': instance.state,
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
