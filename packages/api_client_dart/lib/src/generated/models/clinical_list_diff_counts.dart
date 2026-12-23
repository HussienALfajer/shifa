// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'clinical_list_diff_counts.g.dart';

@JsonSerializable()
class ClinicalListDiffCounts {
  const ClinicalListDiffCounts({
    required this.added,
    required this.regrouped,
    required this.removed,
    required this.renamed,
  });

  factory ClinicalListDiffCounts.fromJson(Map<String, Object?> json) =>
      _$ClinicalListDiffCountsFromJson(json);

  final int added;
  final int regrouped;
  final int removed;
  final int renamed;

  Map<String, Object?> toJson() => _$ClinicalListDiffCountsToJson(this);
}
