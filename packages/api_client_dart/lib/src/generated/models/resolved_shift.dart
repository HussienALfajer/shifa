// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'resolved_shift_source.dart';
import 'shift_mode.dart';
import 'wall_time.dart';

part 'resolved_shift.g.dart';

@JsonSerializable()
class ResolvedShift {
  const ResolvedShift({
    required this.capacity,
    required this.date,
    required this.end,
    required this.endTime,
    required this.mode,
    required this.source,
    required this.start,
    required this.startTime,
    required this.stepMinutes,
  });

  factory ResolvedShift.fromJson(Map<String, Object?> json) =>
      _$ResolvedShiftFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? capacity;
  final String date;
  final DateTime end;
  final WallTime endTime;
  final ShiftMode mode;
  final ResolvedShiftSource source;
  final DateTime start;
  final WallTime startTime;
  @JsonKey(includeIfNull: true)
  final int? stepMinutes;

  Map<String, Object?> toJson() => _$ResolvedShiftToJson(this);
}
