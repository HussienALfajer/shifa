// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_appointment.dart';
import 'follow_up_interval.dart';

part 'visit_follow_up.g.dart';

@JsonSerializable()
class VisitFollowUp {
  const VisitFollowUp({
    required this.appointment,
    required this.date,
    required this.interval,
  });

  factory VisitFollowUp.fromJson(Map<String, Object?> json) =>
      _$VisitFollowUpFromJson(json);

  final FollowUpAppointment appointment;
  final String date;
  final FollowUpInterval interval;

  Map<String, Object?> toJson() => _$VisitFollowUpToJson(this);
}
