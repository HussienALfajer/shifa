// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'merge_clinical_counts.g.dart';

@JsonSerializable()
class MergeClinicalCounts {
  const MergeClinicalCounts({
    required this.attachments,
    required this.documents,
    required this.history,
    required this.problems,
    required this.visits,
  });

  factory MergeClinicalCounts.fromJson(Map<String, Object?> json) =>
      _$MergeClinicalCountsFromJson(json);

  final int attachments;
  final int documents;
  final int history;
  final int problems;
  final int visits;

  Map<String, Object?> toJson() => _$MergeClinicalCountsToJson(this);
}
