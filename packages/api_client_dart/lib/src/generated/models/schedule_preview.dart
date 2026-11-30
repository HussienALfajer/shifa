// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'schedule_preview.g.dart';

@JsonSerializable()
class SchedulePreview {
  const SchedulePreview({
    required this.affectedCount,
    required this.firstDates,
  });

  factory SchedulePreview.fromJson(Map<String, Object?> json) =>
      _$SchedulePreviewFromJson(json);

  final int affectedCount;
  final List<String> firstDates;

  Map<String, Object?> toJson() => _$SchedulePreviewToJson(this);
}
