// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_event_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingEventItem _$MessagingEventItemFromJson(Map<String, dynamic> json) =>
    MessagingEventItem(
      event: $enumDecode(_$MessageEventEnumMap, json['event']),
      lockedOn: json['lockedOn'] as bool,
      onValue: json['on'] as bool,
      waiting: (json['waiting'] as num).toInt(),
      wordings: (json['wordings'] as num).toInt(),
    );

Map<String, dynamic> _$MessagingEventItemToJson(MessagingEventItem instance) =>
    <String, dynamic>{
      'event': instance.event,
      'lockedOn': instance.lockedOn,
      'on': instance.onValue,
      'waiting': instance.waiting,
      'wordings': instance.wordings,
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
};
