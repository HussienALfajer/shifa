// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_walk_in_rule_view.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueWalkInRuleView _$QueueWalkInRuleViewFromJson(Map<String, dynamic> json) =>
    QueueWalkInRuleView(
      n: (json['n'] as num).toInt(),
      rule: $enumDecode(_$QueueWalkInRuleEnumMap, json['rule']),
    );

Map<String, dynamic> _$QueueWalkInRuleViewToJson(
  QueueWalkInRuleView instance,
) => <String, dynamic>{'n': instance.n, 'rule': instance.rule};

const _$QueueWalkInRuleEnumMap = {
  QueueWalkInRule.everyN: 'every_n',
  QueueWalkInRule.arrival: 'arrival',
};
