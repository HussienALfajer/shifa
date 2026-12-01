// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_summary.g.dart';

@JsonSerializable()
class QueueSummary {
  const QueueSummary({
    required this.avgWaitMinutes,
    required this.done,
    required this.inRoom,
    required this.noShow,
    required this.waiting,
  });

  factory QueueSummary.fromJson(Map<String, Object?> json) =>
      _$QueueSummaryFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? avgWaitMinutes;
  final int done;
  final int inRoom;
  final int noShow;
  final int waiting;

  Map<String, Object?> toJson() => _$QueueSummaryToJson(this);
}
