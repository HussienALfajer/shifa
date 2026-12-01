// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_blocked.dart';
import 'calendar_card.dart';
import 'calendar_queue.dart';
import 'calendar_shift.dart';

part 'calendar_week_day.g.dart';

@JsonSerializable()
class CalendarWeekDay {
  const CalendarWeekDay({
    required this.appointments,
    required this.blocked,
    required this.date,
    required this.queues,
    required this.shifts,
    required this.today,
  });

  factory CalendarWeekDay.fromJson(Map<String, Object?> json) =>
      _$CalendarWeekDayFromJson(json);

  final List<CalendarCard> appointments;
  final List<CalendarBlocked> blocked;
  final String date;
  final List<CalendarQueue> queues;
  final List<CalendarShift> shifts;
  final bool today;

  Map<String, Object?> toJson() => _$CalendarWeekDayToJson(this);
}
