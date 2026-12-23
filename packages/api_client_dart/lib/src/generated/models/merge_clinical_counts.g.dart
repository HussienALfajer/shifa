// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merge_clinical_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MergeClinicalCounts _$MergeClinicalCountsFromJson(Map<String, dynamic> json) =>
    MergeClinicalCounts(
      attachments: (json['attachments'] as num).toInt(),
      documents: (json['documents'] as num).toInt(),
      history: (json['history'] as num).toInt(),
      problems: (json['problems'] as num).toInt(),
      visits: (json['visits'] as num).toInt(),
    );

Map<String, dynamic> _$MergeClinicalCountsToJson(
  MergeClinicalCounts instance,
) => <String, dynamic>{
  'attachments': instance.attachments,
  'documents': instance.documents,
  'history': instance.history,
  'problems': instance.problems,
  'visits': instance.visits,
};
