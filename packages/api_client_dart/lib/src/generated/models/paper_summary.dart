// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'summary_change.dart';

part 'paper_summary.g.dart';

@JsonSerializable()
class PaperSummary {
  const PaperSummary({
    required this.changed,
    required this.followUp,
    required this.found,
    required this.todo,
  });

  factory PaperSummary.fromJson(Map<String, Object?> json) =>
      _$PaperSummaryFromJson(json);

  final List<SummaryChange> changed;
  final String followUp;
  final String found;
  final String todo;

  Map<String, Object?> toJson() => _$PaperSummaryToJson(this);
}
