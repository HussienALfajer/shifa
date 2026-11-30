// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'calendar_shift_source.dart';
import 'shift_mode.dart';
import 'wall_time.dart';

part 'calendar_shift.g.dart';

@JsonSerializable()
class CalendarShift {
  const CalendarShift({
    required this.capacity,
    required this.end,
    required this.mode,
    required this.source,
    required this.start,
    required this.stepMinutes,
  });

  factory CalendarShift.fromJson(Map<String, Object?> json) =>
      _$CalendarShiftFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? capacity;
  final String end;
  final ShiftMode mode;
  final CalendarShiftSource source;
  final WallTime start;
  @JsonKey(includeIfNull: true)
  final int? stepMinutes;

  Map<String, Object?> toJson() => _$CalendarShiftToJson(this);
}
