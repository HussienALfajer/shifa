// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_section_saved.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSectionSaved _$VisitSectionSavedFromJson(Map<String, dynamic> json) =>
    VisitSectionSaved(
      byName: json['byName'] as String?,
      savedAt: json['savedAt'] == null
          ? null
          : DateTime.parse(json['savedAt'] as String),
      text: json['text'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$VisitSectionSavedToJson(VisitSectionSaved instance) =>
    <String, dynamic>{
      'byName': instance.byName,
      'savedAt': instance.savedAt?.toIso8601String(),
      'text': instance.text,
      'version': instance.version,
    };
