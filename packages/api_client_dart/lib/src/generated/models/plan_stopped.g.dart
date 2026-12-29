// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'plan_stopped.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlanStopped _$PlanStoppedFromJson(Map<String, dynamic> json) => PlanStopped(
  at: DateTime.parse(json['at'] as String),
  byName: json['byName'] as String?,
  reason: json['reason'] as String,
);

Map<String, dynamic> _$PlanStoppedToJson(PlanStopped instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'reason': instance.reason,
    };
