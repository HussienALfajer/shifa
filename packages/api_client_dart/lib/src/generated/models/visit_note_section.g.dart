// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_note_section.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitNoteSection _$VisitNoteSectionFromJson(Map<String, dynamic> json) =>
    VisitNoteSection(
      addendaCount: (json['addendaCount'] as num).toInt(),
      copiedFrom: json['copiedFrom'] == null
          ? null
          : SectionCopiedFrom.fromJson(
              json['copiedFrom'] as Map<String, dynamic>,
            ),
      linkId: json['linkId'] as String,
      text: json['text'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$VisitNoteSectionToJson(VisitNoteSection instance) =>
    <String, dynamic>{
      'addendaCount': instance.addendaCount,
      'copiedFrom': instance.copiedFrom,
      'linkId': instance.linkId,
      'text': instance.text,
      'version': instance.version,
    };
