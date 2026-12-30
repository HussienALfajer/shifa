// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'archive_consent_text_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ArchiveConsentTextRequest _$ArchiveConsentTextRequestFromJson(
  Map<String, dynamic> json,
) => ArchiveConsentTextRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
);

Map<String, dynamic> _$ArchiveConsentTextRequestToJson(
  ArchiveConsentTextRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
};
