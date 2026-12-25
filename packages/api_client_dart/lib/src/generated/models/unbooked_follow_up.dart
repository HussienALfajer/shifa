// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_reminder.dart';
import 'opt_in_state.dart';
import 'task_patient.dart';

part 'unbooked_follow_up.g.dart';

@JsonSerializable()
class UnbookedFollowUp {
  const UnbookedFollowUp({
    required this.date,
    required this.doctorId,
    required this.doctorName,
    required this.fileNumber,
    required this.lastReminder,
    required this.optIn,
    required this.overdueDays,
    required this.patient,
    required this.phone,
    required this.remindable,
    required this.visitId,
  });

  factory UnbookedFollowUp.fromJson(Map<String, Object?> json) =>
      _$UnbookedFollowUpFromJson(json);

  final String date;
  final String doctorId;
  @JsonKey(includeIfNull: true)
  final String? doctorName;
  @JsonKey(includeIfNull: true)
  final int? fileNumber;
  @JsonKey(includeIfNull: true)
  final FollowUpReminder? lastReminder;
  final OptInState optIn;
  final int overdueDays;
  final TaskPatient patient;
  @JsonKey(includeIfNull: true)
  final String? phone;
  final bool remindable;
  final String visitId;

  Map<String, Object?> toJson() => _$UnbookedFollowUpToJson(this);
}
