// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'report_action.dart';
import 'report_breakdown.dart';
import 'report_column.dart';
import 'report_comparison.dart';
import 'report_coverage.dart';
import 'report_figure.dart';
import 'report_filters.dart';
import 'report_group.dart';
import 'report_key.dart';
import 'report_point.dart';
import 'report_reconciliation.dart';
import 'report_unconverted.dart';

part 'report.g.dart';

@JsonSerializable()
class Report {
  const Report({
    required this.allowed,
    required this.byLeadTime,
    required this.byWeekday,
    required this.columns,
    required this.comparedTo,
    required this.coverage,
    required this.doctorPayouts,
    required this.figures,
    required this.filters,
    required this.generatedAt,
    required this.groups,
    required this.key,
    required this.reconciliation,
    required this.rowCount,
    required this.series,
    required this.seriesKeys,
    required this.timeZone,
    required this.unconverted,
  });

  factory Report.fromJson(Map<String, Object?> json) => _$ReportFromJson(json);

  final List<ReportAction> allowed;
  final List<ReportBreakdown> byLeadTime;
  final List<ReportBreakdown> byWeekday;
  final List<ReportColumn> columns;
  @JsonKey(includeIfNull: true)
  final ReportComparison? comparedTo;
  final ReportCoverage coverage;
  @JsonKey(includeIfNull: true)
  final Money? doctorPayouts;
  final List<ReportFigure> figures;
  final ReportFilters filters;
  final DateTime generatedAt;
  final List<ReportGroup> groups;
  final ReportKey key;
  @JsonKey(includeIfNull: true)
  final ReportReconciliation? reconciliation;
  final int rowCount;
  final List<ReportPoint> series;
  final List<String> seriesKeys;
  final String timeZone;
  final List<ReportUnconverted> unconverted;

  Map<String, Object?> toJson() => _$ReportToJson(this);
}
