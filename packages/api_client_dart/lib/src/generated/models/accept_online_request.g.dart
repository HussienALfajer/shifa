// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'accept_online_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AcceptOnlineRequest _$AcceptOnlineRequestFromJson(Map<String, dynamic> json) =>
    AcceptOnlineRequest(
      commandId: json['commandId'] as String,
      expectedUpdatedAt: DateTime.parse(json['expectedUpdatedAt'] as String),
    );

Map<String, dynamic> _$AcceptOnlineRequestToJson(
  AcceptOnlineRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectedUpdatedAt': instance.expectedUpdatedAt.toIso8601String(),
};
