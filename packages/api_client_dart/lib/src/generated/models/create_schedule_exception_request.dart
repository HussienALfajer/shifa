// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'exception_kind.dart';
import 'shift_mode.dart';
import 'wall_time.dart';

part 'create_schedule_exception_request.g.dart';

@JsonSerializable()
class CreateScheduleExceptionRequest {
  const CreateScheduleExceptionRequest({
    required this.branchId,
    required this.capacity,
    required this.endTime,
    required this.from,
    required this.kind,
    required this.memberId,
    required this.mode,
    required this.reasonKey,
    required this.reasonText,
    required this.startTime,
    required this.stepMinutes,
    required this.to,
  });

  factory CreateScheduleExceptionRequest.fromJson(Map<String, Object?> json) =>
      _$CreateScheduleExceptionRequestFromJson(json);

  final String branchId;
  @JsonKey(includeIfNull: true)
  final int? capacity;
  @JsonKey(includeIfNull: true)
  final WallTime? endTime;
  final String from;
  final ExceptionKind kind;
  @JsonKey(includeIfNull: true)
  final String? memberId;
  @JsonKey(includeIfNull: true)
  final ShiftMode? mode;
  @JsonKey(includeIfNull: true)
  final String? reasonKey;
  @JsonKey(includeIfNull: true)
  final String? reasonText;
  @JsonKey(includeIfNull: true)
  final WallTime? startTime;
  @JsonKey(includeIfNull: true)
  final int? stepMinutes;
  final String to;

  Map<String, Object?> toJson() => _$CreateScheduleExceptionRequestToJson(this);
}
