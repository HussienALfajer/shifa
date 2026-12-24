// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_comparison.g.dart';

@JsonSerializable()
class ReportComparison {
  const ReportComparison({required this.from, required this.to});

  factory ReportComparison.fromJson(Map<String, Object?> json) =>
      _$ReportComparisonFromJson(json);

  final String from;
  final String to;

  Map<String, Object?> toJson() => _$ReportComparisonToJson(this);
}
