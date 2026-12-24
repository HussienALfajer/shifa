// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'stop_verification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StopVerificationRequest _$StopVerificationRequestFromJson(
  Map<String, dynamic> json,
) => StopVerificationRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$StopVerificationRequestToJson(
  StopVerificationRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
};
