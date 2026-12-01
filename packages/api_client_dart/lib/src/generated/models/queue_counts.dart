// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'queue_counts.g.dart';

@JsonSerializable()
class QueueCounts {
  const QueueCounts({
    required this.done,
    required this.noShow,
    required this.waiting,
  });

  factory QueueCounts.fromJson(Map<String, Object?> json) =>
      _$QueueCountsFromJson(json);

  final int done;
  final int noShow;
  final int waiting;

  Map<String, Object?> toJson() => _$QueueCountsToJson(this);
}
