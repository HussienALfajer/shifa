// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_closure.dart';
import 'calendar_doctor.dart';
import 'calendar_room.dart';
import 'calendar_scope.dart';
import 'online_hold.dart';

part 'calendar_day.g.dart';

@JsonSerializable()
class CalendarDay {
  const CalendarDay({
    required this.closure,
    required this.date,
    required this.doctors,
    required this.hasAnySchedule,
    required this.holds,
    required this.needsMovingCount,
    required this.rooms,
    required this.scope,
    required this.timeZone,
    required this.today,
  });

  factory CalendarDay.fromJson(Map<String, Object?> json) =>
      _$CalendarDayFromJson(json);

  @JsonKey(includeIfNull: true)
  final CalendarClosure? closure;
  final String date;
  final List<CalendarDoctor> doctors;
  final bool hasAnySchedule;
  final List<OnlineHold> holds;
  @JsonKey(includeIfNull: true)
  final int? needsMovingCount;
  final List<CalendarRoom> rooms;
  final CalendarScope scope;
  final String timeZone;
  final bool today;

  Map<String, Object?> toJson() => _$CalendarDayToJson(this);
}
