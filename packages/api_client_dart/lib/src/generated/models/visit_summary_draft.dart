// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'visit_summary_draft.g.dart';

@JsonSerializable()
class VisitSummaryDraft {
  const VisitSummaryDraft({
    required this.followUp,
    required this.found,
    required this.todo,
  });

  factory VisitSummaryDraft.fromJson(Map<String, Object?> json) =>
      _$VisitSummaryDraftFromJson(json);

  final String followUp;
  final String found;
  final String todo;

  Map<String, Object?> toJson() => _$VisitSummaryDraftToJson(this);
}
