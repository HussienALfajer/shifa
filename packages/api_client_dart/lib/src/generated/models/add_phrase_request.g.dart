// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_phrase_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddPhraseRequest _$AddPhraseRequestFromJson(Map<String, dynamic> json) =>
    AddPhraseRequest(
      linkId: json['linkId'] as String,
      text: json['text'] as String,
      label: json['label'] as String?,
    );

Map<String, dynamic> _$AddPhraseRequestToJson(AddPhraseRequest instance) =>
    <String, dynamic>{
      'label': ?instance.label,
      'linkId': instance.linkId,
      'text': instance.text,
    };
