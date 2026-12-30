// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_on_paper_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentOnPaperRequest _$ConsentOnPaperRequestFromJson(
  Map<String, dynamic> json,
) => ConsentOnPaperRequest(
  attachmentId: json['attachmentId'] as String,
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  signedOn: json['signedOn'] as String,
  signer: json['signer'] == null
      ? null
      : ConsentSignerInput.fromJson(json['signer'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ConsentOnPaperRequestToJson(
  ConsentOnPaperRequest instance,
) => <String, dynamic>{
  'attachmentId': instance.attachmentId,
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'signedOn': instance.signedOn,
  'signer': instance.signer,
};
