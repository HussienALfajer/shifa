// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';
import 'wall_time.dart';

part 'weekly_shift.g.dart';

@JsonSerializable()
class WeeklyShift {
  const WeeklyShift({
    required this.capacity,
    required this.end,
    required this.mode,
    required this.start,
    required this.weekday,
  });

  factory WeeklyShift.fromJson(Map<String, Object?> json) =>
      _$WeeklyShiftFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? capacity;
  final WallTime end;
  final ShiftMode mode;
  final WallTime start;
  final int weekday;

  Map<String, Object?> toJson() => _$WeeklyShiftToJson(this);
}
