// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'report_cell.dart';

part 'report_point.g.dart';

@JsonSerializable()
class ReportPoint {
  const ReportPoint({required this.day, required this.values});

  factory ReportPoint.fromJson(Map<String, Object?> json) =>
      _$ReportPointFromJson(json);

  final String day;
  final List<ReportCell> values;

  Map<String, Object?> toJson() => _$ReportPointToJson(this);
}
