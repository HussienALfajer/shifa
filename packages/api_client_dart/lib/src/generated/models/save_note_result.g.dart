// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_note_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveNoteResult _$SaveNoteResultFromJson(Map<String, dynamic> json) =>
    SaveNoteResult(
      sections: (json['sections'] as List<dynamic>)
          .map((e) => VisitSection.fromJson(e as Map<String, dynamic>))
          .toList(),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$SaveNoteResultToJson(SaveNoteResult instance) =>
    <String, dynamic>{
      'sections': instance.sections,
      'updatedAt': instance.updatedAt.toIso8601String(),
      'version': instance.version,
    };
