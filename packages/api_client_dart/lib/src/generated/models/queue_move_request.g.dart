// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_move_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueMoveRequest _$QueueMoveRequestFromJson(Map<String, dynamic> json) =>
    QueueMoveRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      expectVersion: (json['expectVersion'] as num).toInt(),
      to: $enumDecode(_$QueueMoveToEnumMap, json['to']),
      appointmentId: json['appointmentId'] as String?,
      deviceId: json['deviceId'] as String?,
    );

Map<String, dynamic> _$QueueMoveRequestToJson(QueueMoveRequest instance) =>
    <String, dynamic>{
      'appointmentId': ?instance.appointmentId,
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'expectVersion': instance.expectVersion,
      'to': instance.to,
    };

const _$QueueMoveToEnumMap = {
  QueueMoveTo.up: 'up',
  QueueMoveTo.down: 'down',
  QueueMoveTo.skip: 'skip',
  QueueMoveTo.after: 'after',
};
