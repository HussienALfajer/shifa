// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'chart_visit.dart';
import 'current_medication.dart';
import 'file_allergy.dart';
import 'file_disease.dart';

part 'visit_chart_summary.g.dart';

@JsonSerializable()
class VisitChartSummary {
  const VisitChartSummary({
    required this.allergies,
    required this.chronic,
    required this.lastVisit,
    required this.medications,
    required this.noKnownAllergy,
  });

  factory VisitChartSummary.fromJson(Map<String, Object?> json) =>
      _$VisitChartSummaryFromJson(json);

  final List<FileAllergy> allergies;
  final List<FileDisease> chronic;
  @JsonKey(includeIfNull: true)
  final ChartVisit? lastVisit;
  final List<CurrentMedication> medications;
  final bool noKnownAllergy;

  Map<String, Object?> toJson() => _$VisitChartSummaryToJson(this);
}
