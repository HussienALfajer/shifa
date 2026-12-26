// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'deletion_plan.g.dart';

@JsonSerializable()
class DeletionPlan {
  const DeletionPlan({
    required this.cancellable,
    required this.days,
    required this.inOneClinic,
    required this.upcoming,
  });

  factory DeletionPlan.fromJson(Map<String, Object?> json) =>
      _$DeletionPlanFromJson(json);

  final int cancellable;
  final int days;
  final bool inOneClinic;
  final int upcoming;

  Map<String, Object?> toJson() => _$DeletionPlanToJson(this);
}
