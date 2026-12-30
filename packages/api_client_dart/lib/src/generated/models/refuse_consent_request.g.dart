// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refuse_consent_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefuseConsentRequest _$RefuseConsentRequestFromJson(
  Map<String, dynamic> json,
) => RefuseConsentRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  onValue: json['on'] as String,
  reason: json['reason'] as String?,
  signature: json['signature'] == null
      ? null
      : PlanSignature.fromJson(json['signature'] as Map<String, dynamic>),
  signer: json['signer'] == null
      ? null
      : ConsentSignerInput.fromJson(json['signer'] as Map<String, dynamic>),
);

Map<String, dynamic> _$RefuseConsentRequestToJson(
  RefuseConsentRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'on': instance.onValue,
  'reason': instance.reason,
  'signature': instance.signature,
  'signer': instance.signer,
};
