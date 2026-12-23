// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'note_section_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NoteSectionInput _$NoteSectionInputFromJson(Map<String, dynamic> json) =>
    NoteSectionInput(
      baseVersion: (json['baseVersion'] as num).toInt(),
      linkId: json['linkId'] as String,
      text: json['text'] as String,
    );

Map<String, dynamic> _$NoteSectionInputToJson(NoteSectionInput instance) =>
    <String, dynamic>{
      'baseVersion': instance.baseVersion,
      'linkId': instance.linkId,
      'text': instance.text,
    };
