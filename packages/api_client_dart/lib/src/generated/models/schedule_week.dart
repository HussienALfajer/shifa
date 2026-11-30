// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'weekly_shift.dart';

part 'schedule_week.g.dart';

@JsonSerializable()
class ScheduleWeek {
  const ScheduleWeek({
    required this.effectiveFrom,
    required this.effectiveUntil,
    required this.shifts,
  });

  factory ScheduleWeek.fromJson(Map<String, Object?> json) =>
      _$ScheduleWeekFromJson(json);

  final String effectiveFrom;
  @JsonKey(includeIfNull: true)
  final String? effectiveUntil;
  final List<WeeklyShift> shifts;

  Map<String, Object?> toJson() => _$ScheduleWeekToJson(this);
}
