// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'answer_how.dart';
import 'document_number.dart';
import 'plan_guardian.dart';
import 'plan_item_answer.dart';

part 'plan_answer_row.g.dart';

@JsonSerializable()
class PlanAnswerRow {
  const PlanAnswerRow({
    required this.at,
    required this.byName,
    required this.guardian,
    required this.how,
    required this.items,
    required this.offerNumber,
  });

  factory PlanAnswerRow.fromJson(Map<String, Object?> json) =>
      _$PlanAnswerRowFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final PlanGuardian? guardian;
  final AnswerHow how;
  final List<PlanItemAnswer> items;
  final DocumentNumber offerNumber;

  Map<String, Object?> toJson() => _$PlanAnswerRowToJson(this);
}
