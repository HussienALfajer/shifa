// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'switch_messaging_event.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SwitchMessagingEvent _$SwitchMessagingEventFromJson(
  Map<String, dynamic> json,
) => SwitchMessagingEvent(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as bool,
);

Map<String, dynamic> _$SwitchMessagingEventToJson(
  SwitchMessagingEvent instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'on': instance.onValue,
};
