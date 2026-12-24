// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'today_counts.g.dart';

@JsonSerializable()
class TodayCounts {
  const TodayCounts({
    required this.all,
    required this.cancelled,
    required this.printed,
    required this.waiting,
  });

  factory TodayCounts.fromJson(Map<String, Object?> json) =>
      _$TodayCountsFromJson(json);

  final int all;
  final int cancelled;
  final int printed;
  final int waiting;

  Map<String, Object?> toJson() => _$TodayCountsToJson(this);
}
