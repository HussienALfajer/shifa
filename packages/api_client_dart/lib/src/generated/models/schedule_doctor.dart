// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'schedule_status.dart';

part 'schedule_doctor.g.dart';

@JsonSerializable()
class ScheduleDoctor {
  const ScheduleDoctor({
    required this.days,
    required this.memberId,
    required this.name,
    required this.pendingFrom,
    required this.status,
    required this.weeklyMinutes,
  });

  factory ScheduleDoctor.fromJson(Map<String, Object?> json) =>
      _$ScheduleDoctorFromJson(json);

  final int days;
  final String memberId;
  final String name;
  @JsonKey(includeIfNull: true)
  final String? pendingFrom;
  final ScheduleStatus status;
  final int weeklyMinutes;

  Map<String, Object?> toJson() => _$ScheduleDoctorToJson(this);
}
