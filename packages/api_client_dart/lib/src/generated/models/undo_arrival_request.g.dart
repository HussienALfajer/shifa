// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'undo_arrival_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UndoArrivalRequest _$UndoArrivalRequestFromJson(Map<String, dynamic> json) =>
    UndoArrivalRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      expectVersion: (json['expectVersion'] as num).toInt(),
      deviceId: json['deviceId'] as String?,
    );

Map<String, dynamic> _$UndoArrivalRequestToJson(UndoArrivalRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceId': ?instance.deviceId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'expectVersion': instance.expectVersion,
    };
