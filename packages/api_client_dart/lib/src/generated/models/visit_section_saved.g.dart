// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visit_section_saved.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitSectionSaved _$VisitSectionSavedFromJson(Map<String, dynamic> json) =>
    VisitSectionSaved(
      byName: json['byName'] as String?,
      dentalRecords: (json['dentalRecords'] as List<dynamic>)
          .map((e) => NotedToothRecord.fromJson(e as Map<String, dynamic>))
          .toList(),
      savedAt: json['savedAt'] == null
          ? null
          : DateTime.parse(json['savedAt'] as String),
      text: json['text'] as String,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$VisitSectionSavedToJson(VisitSectionSaved instance) =>
    <String, dynamic>{
      'byName': instance.byName,
      'dentalRecords': instance.dentalRecords,
      'savedAt': instance.savedAt?.toIso8601String(),
      'text': instance.text,
      'version': instance.version,
    };
