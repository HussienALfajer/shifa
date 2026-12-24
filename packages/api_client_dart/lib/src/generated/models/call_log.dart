// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_log_item.dart';
import 'call_log_summary.dart';

part 'call_log.g.dart';

@JsonSerializable()
class CallLog {
  const CallLog({
    required this.items,
    required this.nextCursor,
    required this.summary,
    required this.timeZone,
    required this.voiceEnabled,
  });

  factory CallLog.fromJson(Map<String, Object?> json) =>
      _$CallLogFromJson(json);

  final List<CallLogItem> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final CallLogSummary summary;
  final String timeZone;
  final bool voiceEnabled;

  Map<String, Object?> toJson() => _$CallLogToJson(this);
}
