// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'timeline_doctor.dart';
import 'timeline_item.dart';

part 'chart_timeline.g.dart';

@JsonSerializable()
class ChartTimeline {
  const ChartTimeline({
    required this.doctors,
    required this.items,
    required this.next,
  });

  factory ChartTimeline.fromJson(Map<String, Object?> json) =>
      _$ChartTimelineFromJson(json);

  final List<TimelineDoctor> doctors;
  final List<TimelineItem> items;
  @JsonKey(includeIfNull: true)
  final String? next;

  Map<String, Object?> toJson() => _$ChartTimelineToJson(this);
}
