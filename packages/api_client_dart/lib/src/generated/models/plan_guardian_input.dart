// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'guardian_relation.dart';

part 'plan_guardian_input.g.dart';

@JsonSerializable()
class PlanGuardianInput {
  const PlanGuardianInput({required this.name, required this.relation});

  factory PlanGuardianInput.fromJson(Map<String, Object?> json) =>
      _$PlanGuardianInputFromJson(json);

  final String name;
  final GuardianRelation relation;

  Map<String, Object?> toJson() => _$PlanGuardianInputToJson(this);
}
