// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';
import 'wall_time.dart';

part 'free_time_shift.g.dart';

@JsonSerializable()
class FreeTimeShift {
  const FreeTimeShift({
    required this.end,
    required this.mode,
    required this.overbookLimit,
    required this.overbookUsed,
    required this.shiftId,
    required this.start,
  });

  factory FreeTimeShift.fromJson(Map<String, Object?> json) =>
      _$FreeTimeShiftFromJson(json);

  final WallTime end;
  final ShiftMode mode;
  final int overbookLimit;
  final int overbookUsed;
  final WallTime shiftId;
  final WallTime start;

  Map<String, Object?> toJson() => _$FreeTimeShiftToJson(this);
}
