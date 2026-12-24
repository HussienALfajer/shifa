// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reopen_verification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReopenVerificationRequest _$ReopenVerificationRequestFromJson(
  Map<String, dynamic> json,
) => ReopenVerificationRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$ReopenVerificationRequestToJson(
  ReopenVerificationRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
};
