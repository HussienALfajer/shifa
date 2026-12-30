// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'cancel_consent_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CancelConsentRequest _$CancelConsentRequestFromJson(
  Map<String, dynamic> json,
) => CancelConsentRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$CancelConsentRequestToJson(
  CancelConsentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
};
