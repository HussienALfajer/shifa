// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'paper_total.dart';
import 'paper_treatment.dart';
import 'plan_phase.dart';

part 'plan_paper.g.dart';

@JsonSerializable()
class PlanPaper {
  const PlanPaper({
    required this.items,
    required this.phases,
    required this.totals,
    required this.validUntil,
  });

  factory PlanPaper.fromJson(Map<String, Object?> json) =>
      _$PlanPaperFromJson(json);

  final List<PaperTreatment> items;
  final List<PlanPhase> phases;
  final List<PaperTotal> totals;
  final String validUntil;

  Map<String, Object?> toJson() => _$PlanPaperToJson(this);
}
