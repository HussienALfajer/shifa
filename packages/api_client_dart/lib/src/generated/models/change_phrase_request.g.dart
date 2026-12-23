// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_phrase_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangePhraseRequest _$ChangePhraseRequestFromJson(Map<String, dynamic> json) =>
    ChangePhraseRequest(
      expectVersion: (json['expectVersion'] as num).toInt(),
      label: json['label'] as String?,
      linkId: json['linkId'] as String?,
      text: json['text'] as String?,
    );

Map<String, dynamic> _$ChangePhraseRequestToJson(
  ChangePhraseRequest instance,
) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'label': ?instance.label,
  'linkId': ?instance.linkId,
  'text': ?instance.text,
};
