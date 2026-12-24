// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_all_messaging.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopAllMessaging _$StopAllMessagingFromJson(Map<String, dynamic> json) =>
    StopAllMessaging(
      commandId: json['commandId'] as String,
      reason: json['reason'] as String,
      stopped: json['stopped'] as bool,
    );

Map<String, dynamic> _$StopAllMessagingToJson(StopAllMessaging instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'reason': instance.reason,
      'stopped': instance.stopped,
    };
