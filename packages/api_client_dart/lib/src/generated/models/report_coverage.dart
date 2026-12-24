// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'report_coverage.g.dart';

@JsonSerializable()
class ReportCoverage {
  const ReportCoverage({required this.branches, required this.ofBranches});

  factory ReportCoverage.fromJson(Map<String, Object?> json) =>
      _$ReportCoverageFromJson(json);

  final int branches;
  final int ofBranches;

  Map<String, Object?> toJson() => _$ReportCoverageToJson(this);
}
