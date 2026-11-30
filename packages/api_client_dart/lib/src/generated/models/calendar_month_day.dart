// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_closure.dart';
import 'calendar_leave.dart';
import 'calendar_queue_fill.dart';

part 'calendar_month_day.g.dart';

@JsonSerializable()
class CalendarMonthDay {
  const CalendarMonthDay({
    required this.appointmentCount,
    required this.closure,
    required this.date,
    required this.inMonth,
    required this.leave,
    required this.off,
    required this.queueFill,
    required this.today,
  });

  factory CalendarMonthDay.fromJson(Map<String, Object?> json) =>
      _$CalendarMonthDayFromJson(json);

  final int appointmentCount;
  @JsonKey(includeIfNull: true)
  final CalendarClosure? closure;
  final String date;
  final bool inMonth;
  final List<CalendarLeave> leave;
  final bool off;
  @JsonKey(includeIfNull: true)
  final CalendarQueueFill? queueFill;
  final bool today;

  Map<String, Object?> toJson() => _$CalendarMonthDayToJson(this);
}
