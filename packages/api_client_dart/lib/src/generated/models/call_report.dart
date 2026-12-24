// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_outcome.dart';
import 'call_outcome_reason.dart';

part 'call_report.g.dart';

@JsonSerializable()
class CallReport {
  const CallReport({
    required this.at,
    required this.callId,
    required this.reason,
    required this.result,
  });

  factory CallReport.fromJson(Map<String, Object?> json) =>
      _$CallReportFromJson(json);

  final DateTime at;
  final String callId;
  @JsonKey(includeIfNull: true)
  final CallOutcomeReason? reason;
  final CallOutcome result;

  Map<String, Object?> toJson() => _$CallReportToJson(this);
}
