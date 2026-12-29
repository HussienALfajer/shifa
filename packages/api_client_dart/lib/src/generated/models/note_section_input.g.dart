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
      copiedFrom: json['copiedFrom'] as String?,
      dentalRecords: (json['dentalRecords'] as List<dynamic>?)
          ?.map((e) => NotedToothRecord.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$NoteSectionInputToJson(NoteSectionInput instance) =>
    <String, dynamic>{
      'baseVersion': instance.baseVersion,
      'copiedFrom': ?instance.copiedFrom,
      'dentalRecords': ?instance.dentalRecords,
      'linkId': instance.linkId,
      'text': instance.text,
    };
