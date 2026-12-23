// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'clinical_list_diff_counts.dart';
import 'clinical_list_item.dart';
import 'clinical_list_rename.dart';

part 'clinical_list_diff.g.dart';

@JsonSerializable()
class ClinicalListDiff {
  const ClinicalListDiff({
    required this.added,
    required this.counts,
    required this.from,
    required this.regrouped,
    required this.removed,
    required this.renamed,
    required this.to,
  });

  factory ClinicalListDiff.fromJson(Map<String, Object?> json) =>
      _$ClinicalListDiffFromJson(json);

  final List<ClinicalListItem> added;
  final ClinicalListDiffCounts counts;
  @JsonKey(includeIfNull: true)
  final String? from;
  final List<ClinicalListRename> regrouped;
  final List<ClinicalListItem> removed;
  final List<ClinicalListRename> renamed;
  final String to;

  Map<String, Object?> toJson() => _$ClinicalListDiffToJson(this);
}
