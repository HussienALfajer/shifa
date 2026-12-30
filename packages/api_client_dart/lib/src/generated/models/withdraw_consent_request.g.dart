// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'withdraw_consent_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WithdrawConsentRequest _$WithdrawConsentRequestFromJson(
  Map<String, dynamic> json,
) => WithdrawConsentRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as String,
  reason: json['reason'] as String?,
);

Map<String, dynamic> _$WithdrawConsentRequestToJson(
  WithdrawConsentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'on': instance.onValue,
  'reason': instance.reason,
};
