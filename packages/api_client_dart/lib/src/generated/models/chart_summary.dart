// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_visit.dart';
import 'clinical_action.dart';
import 'current_medication.dart';
import 'history_reviewed.dart';
import 'mouth_access.dart';
import 'problem.dart';
import 'vital_trend.dart';

part 'chart_summary.g.dart';

@JsonSerializable()
class ChartSummary {
  const ChartSummary({
    required this.allowed,
    required this.lastVisits,
    required this.medications,
    required this.problems,
    required this.reviewedHistory,
    required this.teeth,
    required this.vitalsTrend,
  });

  factory ChartSummary.fromJson(Map<String, Object?> json) =>
      _$ChartSummaryFromJson(json);

  final List<ClinicalAction> allowed;
  final List<ChartVisit> lastVisits;
  final List<CurrentMedication> medications;
  final List<Problem> problems;
  @JsonKey(includeIfNull: true)
  final HistoryReviewed? reviewedHistory;
  @JsonKey(includeIfNull: true)
  final MouthAccess? teeth;
  final List<VitalTrend> vitalsTrend;

  Map<String, Object?> toJson() => _$ChartSummaryToJson(this);
}
