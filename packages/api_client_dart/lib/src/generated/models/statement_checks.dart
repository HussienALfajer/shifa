// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'statement_missing_lab.dart';
import 'statement_open_session.dart';

part 'statement_checks.g.dart';

@JsonSerializable()
class StatementChecks {
  const StatementChecks({
    required this.matchesReport,
    required this.missingLabCost,
    required this.openSessions,
  });

  factory StatementChecks.fromJson(Map<String, Object?> json) =>
      _$StatementChecksFromJson(json);

  final bool matchesReport;
  final List<StatementMissingLab> missingLabCost;
  final List<StatementOpenSession> openSessions;

  Map<String, Object?> toJson() => _$StatementChecksToJson(this);
}
