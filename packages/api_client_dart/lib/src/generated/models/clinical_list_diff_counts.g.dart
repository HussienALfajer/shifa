// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_diff_counts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListDiffCounts _$ClinicalListDiffCountsFromJson(
  Map<String, dynamic> json,
) => ClinicalListDiffCounts(
  added: (json['added'] as num).toInt(),
  regrouped: (json['regrouped'] as num).toInt(),
  removed: (json['removed'] as num).toInt(),
  renamed: (json['renamed'] as num).toInt(),
);

Map<String, dynamic> _$ClinicalListDiffCountsToJson(
  ClinicalListDiffCounts instance,
) => <String, dynamic>{
  'added': instance.added,
  'regrouped': instance.regrouped,
  'removed': instance.removed,
  'renamed': instance.renamed,
};
