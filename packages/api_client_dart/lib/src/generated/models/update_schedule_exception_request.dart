// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'shift_mode.dart';
import 'wall_time.dart';

part 'update_schedule_exception_request.g.dart';

@JsonSerializable()
class UpdateScheduleExceptionRequest {
  const UpdateScheduleExceptionRequest({
    required this.capacity,
    required this.endTime,
    required this.expectedUpdatedAt,
    required this.from,
    required this.mode,
    required this.reasonKey,
    required this.reasonText,
    required this.startTime,
    required this.stepMinutes,
    required this.to,
  });

  factory UpdateScheduleExceptionRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateScheduleExceptionRequestFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? capacity;
  @JsonKey(includeIfNull: true)
  final WallTime? endTime;
  final DateTime expectedUpdatedAt;
  final String from;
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

  Map<String, Object?> toJson() => _$UpdateScheduleExceptionRequestToJson(this);
}
