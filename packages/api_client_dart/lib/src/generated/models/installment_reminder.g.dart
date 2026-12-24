// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'installment_reminder.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstallmentReminder _$InstallmentReminderFromJson(Map<String, dynamic> json) =>
    InstallmentReminder(
      at: json['at'] == null ? null : DateTime.parse(json['at'] as String),
      dueOn: json['dueOn'] as String,
      state: $enumDecode(_$MessageStateEnumMap, json['state']),
    );

Map<String, dynamic> _$InstallmentReminderToJson(
  InstallmentReminder instance,
) => <String, dynamic>{
  'at': instance.at?.toIso8601String(),
  'dueOn': instance.dueOn,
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
