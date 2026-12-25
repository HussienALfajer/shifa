// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_event_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingEventItem _$MessagingEventItemFromJson(Map<String, dynamic> json) =>
    MessagingEventItem(
      event: $enumDecode(_$ClinicEventEnumMap, json['event']),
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

const _$ClinicEventEnumMap = {
  ClinicEvent.booked: 'booked',
  ClinicEvent.moved: 'moved',
  ClinicEvent.cancelled: 'cancelled',
  ClinicEvent.reminder: 'reminder',
  ClinicEvent.reminderSoon: 'reminder_soon',
  ClinicEvent.delay: 'delay',
  ClinicEvent.delayCleared: 'delay_cleared',
  ClinicEvent.followUp: 'follow_up',
  ClinicEvent.installment: 'installment',
};
