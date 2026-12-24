// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_profile_text_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveProfileTextRequest _$SaveProfileTextRequestFromJson(
  Map<String, dynamic> json,
) => SaveProfileTextRequest(
  commandId: json['commandId'] as String,
  expectVersion: (json['expectVersion'] as num).toInt(),
  text: json['text'] as String?,
);

Map<String, dynamic> _$SaveProfileTextRequestToJson(
  SaveProfileTextRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'expectVersion': instance.expectVersion,
  'text': instance.text,
};
