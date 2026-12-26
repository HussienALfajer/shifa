// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_commands_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineCommandsRequest _$OfflineCommandsRequestFromJson(
  Map<String, dynamic> json,
) => OfflineCommandsRequest(
  commands: (json['commands'] as List<dynamic>)
      .map((e) => OfflineCommand.fromJson(e as Map<String, dynamic>))
      .toList(),
  deviceId: json['deviceId'] as String,
  sentAt: json['sentAt'] == null
      ? null
      : DateTime.parse(json['sentAt'] as String),
);

Map<String, dynamic> _$OfflineCommandsRequestToJson(
  OfflineCommandsRequest instance,
) => <String, dynamic>{
  'commands': instance.commands,
  'deviceId': instance.deviceId,
  'sentAt': ?instance.sentAt?.toIso8601String(),
};
