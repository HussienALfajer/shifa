// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSection _$VisitSectionFromJson(Map<String, dynamic> json) => VisitSection(
  copiedFrom: json['copiedFrom'] == null
      ? null
      : SectionCopiedFrom.fromJson(json['copiedFrom'] as Map<String, dynamic>),
  linkId: json['linkId'] as String,
  text: json['text'] as String,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$VisitSectionToJson(VisitSection instance) =>
    <String, dynamic>{
      'copiedFrom': instance.copiedFrom,
      'linkId': instance.linkId,
      'text': instance.text,
      'version': instance.version,
    };
