// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_draft_phase.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanDraftPhase _$PlanDraftPhaseFromJson(Map<String, dynamic> json) =>
    PlanDraftPhase(
      name: json['name'] as String?,
      was: (json['was'] as num?)?.toInt(),
    );

Map<String, dynamic> _$PlanDraftPhaseToJson(PlanDraftPhase instance) =>
    <String, dynamic>{'name': instance.name, 'was': instance.was};
