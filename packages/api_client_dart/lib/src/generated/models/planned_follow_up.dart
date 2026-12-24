// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'bundle_follow_up.dart';

part 'planned_follow_up.g.dart';

@JsonSerializable()
class PlannedFollowUp {
  const PlannedFollowUp({required this.date, required this.interval});

  factory PlannedFollowUp.fromJson(Map<String, Object?> json) =>
      _$PlannedFollowUpFromJson(json);

  final String date;
  final BundleFollowUp interval;

  Map<String, Object?> toJson() => _$PlannedFollowUpToJson(this);
}
