// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_message_again.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendMessageAgain _$SendMessageAgainFromJson(Map<String, dynamic> json) =>
    SendMessageAgain(
      commandId: json['commandId'] as String,
      event: $enumDecode(_$ResendableEventEnumMap, json['event']),
    );

Map<String, dynamic> _$SendMessageAgainToJson(SendMessageAgain instance) =>
    <String, dynamic>{'commandId': instance.commandId, 'event': instance.event};

const _$ResendableEventEnumMap = {
  ResendableEvent.reminder: 'reminder',
  ResendableEvent.moved: 'moved',
  ResendableEvent.cancelled: 'cancelled',
};
