// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'other_branch_week.dart';
import 'schedule_week.dart';

part 'schedule.g.dart';

@JsonSerializable()
class Schedule {
  const Schedule({
    required this.branchId,
    required this.current,
    required this.memberId,
    required this.otherBranches,
    required this.overbookLimit,
    required this.pending,
    required this.stepMinutes,
    required this.temporary,
    required this.timeZone,
    required this.updatedAt,
    this.movedToNeedsMoving,
  });

  factory Schedule.fromJson(Map<String, Object?> json) =>
      _$ScheduleFromJson(json);

  final String branchId;
  @JsonKey(includeIfNull: true)
  final ScheduleWeek? current;
  final String memberId;
  @JsonKey(includeIfNull: false)
  final int? movedToNeedsMoving;
  final List<OtherBranchWeek> otherBranches;
  final int overbookLimit;
  @JsonKey(includeIfNull: true)
  final ScheduleWeek? pending;
  final int stepMinutes;
  @JsonKey(includeIfNull: true)
  final ScheduleWeek? temporary;
  final String timeZone;
  @JsonKey(includeIfNull: true)
  final DateTime? updatedAt;

  Map<String, Object?> toJson() => _$ScheduleToJson(this);
}
