// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinical_list_diff.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicalListDiff _$ClinicalListDiffFromJson(Map<String, dynamic> json) =>
    ClinicalListDiff(
      added: (json['added'] as List<dynamic>)
          .map((e) => ClinicalListItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      counts: ClinicalListDiffCounts.fromJson(
        json['counts'] as Map<String, dynamic>,
      ),
      from: json['from'] as String?,
      regrouped: (json['regrouped'] as List<dynamic>)
          .map((e) => ClinicalListRename.fromJson(e as Map<String, dynamic>))
          .toList(),
      removed: (json['removed'] as List<dynamic>)
          .map((e) => ClinicalListItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      renamed: (json['renamed'] as List<dynamic>)
          .map((e) => ClinicalListRename.fromJson(e as Map<String, dynamic>))
          .toList(),
      to: json['to'] as String,
    );

Map<String, dynamic> _$ClinicalListDiffToJson(ClinicalListDiff instance) =>
    <String, dynamic>{
      'added': instance.added,
      'counts': instance.counts,
      'from': instance.from,
      'regrouped': instance.regrouped,
      'removed': instance.removed,
      'renamed': instance.renamed,
      'to': instance.to,
    };
