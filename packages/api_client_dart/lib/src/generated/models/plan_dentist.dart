// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_dentist.g.dart';

@JsonSerializable()
class PlanDentist {
  const PlanDentist({
    required this.active,
    required this.id,
    required this.name,
  });

  factory PlanDentist.fromJson(Map<String, Object?> json) =>
      _$PlanDentistFromJson(json);

  final bool active;
  final String id;
  final String name;

  Map<String, Object?> toJson() => _$PlanDentistToJson(this);
}
