// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_month_day.dart';

part 'calendar_month.g.dart';

@JsonSerializable()
class CalendarMonth {
  const CalendarMonth({required this.days, required this.timeZone});

  factory CalendarMonth.fromJson(Map<String, Object?> json) =>
      _$CalendarMonthFromJson(json);

  final List<CalendarMonthDay> days;
  final String timeZone;

  Map<String, Object?> toJson() => _$CalendarMonthToJson(this);
}
