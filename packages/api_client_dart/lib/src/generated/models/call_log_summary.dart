// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'call_log_summary.g.dart';

@JsonSerializable()
class CallLogSummary {
  const CallLogSummary({
    required this.calls,
    required this.heard,
    required this.recalls,
    required this.unheard,
  });

  factory CallLogSummary.fromJson(Map<String, Object?> json) =>
      _$CallLogSummaryFromJson(json);

  final int calls;
  final int heard;
  final int recalls;
  final int unheard;

  Map<String, Object?> toJson() => _$CallLogSummaryToJson(this);
}
