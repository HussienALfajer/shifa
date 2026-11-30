// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'weekly_shift.dart';

part 'set_schedule_request.g.dart';

@JsonSerializable()
class SetScheduleRequest {
  const SetScheduleRequest({
    required this.branchId,
    required this.effectiveUntil,
    required this.expectedUpdatedAt,
    required this.overbookLimit,
    required this.shifts,
    required this.stepMinutes,
    this.effectiveFrom,
  });

  factory SetScheduleRequest.fromJson(Map<String, Object?> json) =>
      _$SetScheduleRequestFromJson(json);

  final String branchId;
  @JsonKey(includeIfNull: false)
  final String? effectiveFrom;
  @JsonKey(includeIfNull: true)
  final String? effectiveUntil;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedUpdatedAt;
  final int overbookLimit;
  final List<WeeklyShift> shifts;
  final int stepMinutes;

  Map<String, Object?> toJson() => _$SetScheduleRequestToJson(this);
}
