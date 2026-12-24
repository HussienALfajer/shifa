// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'follow_up_interval.dart';

part 'visit_planned_follow_up.g.dart';

@JsonSerializable()
class VisitPlannedFollowUp {
  const VisitPlannedFollowUp({required this.date, required this.interval});

  factory VisitPlannedFollowUp.fromJson(Map<String, Object?> json) =>
      _$VisitPlannedFollowUpFromJson(json);

  final String date;
  final FollowUpInterval interval;

  Map<String, Object?> toJson() => _$VisitPlannedFollowUpToJson(this);
}
