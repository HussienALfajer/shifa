// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_scope.dart';
import 'calendar_week_day.dart';

part 'calendar_week.g.dart';

@JsonSerializable()
class CalendarWeek {
  const CalendarWeek({
    required this.days,
    required this.needsMovingCount,
    required this.scope,
    required this.timeZone,
  });

  factory CalendarWeek.fromJson(Map<String, Object?> json) =>
      _$CalendarWeekFromJson(json);

  final List<CalendarWeekDay> days;
  @JsonKey(includeIfNull: true)
  final int? needsMovingCount;
  final CalendarScope scope;
  final String timeZone;

  Map<String, Object?> toJson() => _$CalendarWeekToJson(this);
}
