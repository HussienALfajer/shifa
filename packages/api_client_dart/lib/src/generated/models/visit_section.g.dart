// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSection _$VisitSectionFromJson(Map<String, dynamic> json) => VisitSection(
  linkId: json['linkId'] as String,
  text: json['text'] as String,
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$VisitSectionToJson(VisitSection instance) =>
    <String, dynamic>{
      'linkId': instance.linkId,
      'text': instance.text,
      'version': instance.version,
    };
