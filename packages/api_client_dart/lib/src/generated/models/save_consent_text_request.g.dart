// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_consent_text_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveConsentTextRequest _$SaveConsentTextRequestFromJson(
  Map<String, dynamic> json,
) => SaveConsentTextRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  parts: ConsentPartsInput.fromJson(json['parts'] as Map<String, dynamic>),
  statement: json['statement'] as String,
  title: json['title'] as String,
);

Map<String, dynamic> _$SaveConsentTextRequestToJson(
  SaveConsentTextRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'parts': instance.parts,
  'statement': instance.statement,
  'title': instance.title,
};
