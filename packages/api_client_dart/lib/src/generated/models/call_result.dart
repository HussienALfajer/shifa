// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_outcome.dart';
import 'call_outcome_reason.dart';

part 'call_result.g.dart';

@JsonSerializable()
class CallResult {
  const CallResult({
    required this.at,
    required this.reason,
    required this.result,
    required this.screenId,
    required this.screenName,
  });

  factory CallResult.fromJson(Map<String, Object?> json) =>
      _$CallResultFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final CallOutcomeReason? reason;
  final CallOutcome result;
  @JsonKey(includeIfNull: true)
  final String? screenId;
  @JsonKey(includeIfNull: true)
  final String? screenName;

  Map<String, Object?> toJson() => _$CallResultToJson(this);
}
