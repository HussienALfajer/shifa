// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_room_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueRoomRequest _$QueueRoomRequestFromJson(Map<String, dynamic> json) =>
    QueueRoomRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      roomId: json['roomId'] as String?,
      deviceId: json['deviceId'] as String?,
    );

Map<String, dynamic> _$QueueRoomRequestToJson(QueueRoomRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'roomId': instance.roomId,
    };
