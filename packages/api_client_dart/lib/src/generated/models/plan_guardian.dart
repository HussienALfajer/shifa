// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'guardian_relation.dart';

part 'plan_guardian.g.dart';

@JsonSerializable()
class PlanGuardian {
  const PlanGuardian({required this.name, required this.relation});

  factory PlanGuardian.fromJson(Map<String, Object?> json) =>
      _$PlanGuardianFromJson(json);

  final String name;
  final GuardianRelation relation;

  Map<String, Object?> toJson() => _$PlanGuardianToJson(this);
}
