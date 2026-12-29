// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'plan_draft_phase.g.dart';

@JsonSerializable()
class PlanDraftPhase {
  const PlanDraftPhase({required this.name, required this.was});

  factory PlanDraftPhase.fromJson(Map<String, Object?> json) =>
      _$PlanDraftPhaseFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? name;
  @JsonKey(includeIfNull: true)
  final int? was;

  Map<String, Object?> toJson() => _$PlanDraftPhaseToJson(this);
}
