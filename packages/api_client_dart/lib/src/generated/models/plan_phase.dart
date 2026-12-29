// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_phase.g.dart';

@JsonSerializable()
class PlanPhase {
  const PlanPhase({required this.name});

  factory PlanPhase.fromJson(Map<String, Object?> json) =>
      _$PlanPhaseFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? name;

  Map<String, Object?> toJson() => _$PlanPhaseToJson(this);
}
