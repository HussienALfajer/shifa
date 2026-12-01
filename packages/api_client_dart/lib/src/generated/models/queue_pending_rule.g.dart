// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_pending_rule.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueuePendingRule _$QueuePendingRuleFromJson(Map<String, dynamic> json) =>
    QueuePendingRule(
      appliesFrom: DateTime.parse(json['appliesFrom'] as String),
      n: (json['n'] as num).toInt(),
      walkInRule: $enumDecode(_$QueueWalkInRuleEnumMap, json['walkInRule']),
    );

Map<String, dynamic> _$QueuePendingRuleToJson(QueuePendingRule instance) =>
    <String, dynamic>{
      'appliesFrom': instance.appliesFrom.toIso8601String(),
      'n': instance.n,
      'walkInRule': instance.walkInRule,
    };

const _$QueueWalkInRuleEnumMap = {
  QueueWalkInRule.everyN: 'every_n',
  QueueWalkInRule.arrival: 'arrival',
};
