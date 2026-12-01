// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'exception_kind.dart';
import 'exception_reason_key.dart';
import 'shift_mode.dart';
import 'wall_time.dart';

part 'schedule_exception.g.dart';

@JsonSerializable()
class ScheduleException {
  const ScheduleException({
    required this.affectedCount,
    required this.branchId,
    required this.capacity,
    required this.createdAt,
    required this.createdByName,
    required this.doctorName,
    required this.endTime,
    required this.from,
    required this.id,
    required this.inactive,
    required this.kind,
    required this.memberId,
    required this.mode,
    required this.reasonKey,
    required this.reasonText,
    required this.removedAt,
    required this.startTime,
    required this.stepMinutes,
    required this.to,
    required this.updatedAt,
    this.movedToNeedsMoving,
    this.returnedFromNeedsMoving,
  });

  factory ScheduleException.fromJson(Map<String, Object?> json) =>
      _$ScheduleExceptionFromJson(json);

  final int affectedCount;
  @JsonKey(includeIfNull: true)
  final String? branchId;
  @JsonKey(includeIfNull: true)
  final int? capacity;
  final DateTime createdAt;
  @JsonKey(includeIfNull: true)
  final String? createdByName;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final WallTime? endTime;
  final String from;
  final String id;
  final bool inactive;
  final ExceptionKind kind;
  @JsonKey(includeIfNull: true)
  final String? memberId;
  @JsonKey(includeIfNull: true)
  final ShiftMode? mode;
  @JsonKey(includeIfNull: false)
  final int? movedToNeedsMoving;
  @JsonKey(includeIfNull: true)
  final ExceptionReasonKey? reasonKey;
  @JsonKey(includeIfNull: true)
  final String? reasonText;
  @JsonKey(includeIfNull: true)
  final DateTime? removedAt;
  @JsonKey(includeIfNull: false)
  final int? returnedFromNeedsMoving;
  @JsonKey(includeIfNull: true)
  final WallTime? startTime;
  @JsonKey(includeIfNull: true)
  final int? stepMinutes;
  final String to;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$ScheduleExceptionToJson(this);
}
