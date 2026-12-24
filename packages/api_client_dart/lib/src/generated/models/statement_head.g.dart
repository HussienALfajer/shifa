// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_head.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementHead _$StatementHeadFromJson(Map<String, dynamic> json) =>
    StatementHead(
      active: json['active'] as bool,
      allowed: (json['allowed'] as List<dynamic>)
          .map((e) => $enumDecode(_$StatementActionEnumMap, e))
          .toList(),
      blockedBy: json['blockedBy'] as StatementMonth?,
      collected: Money.fromJson(json['collected'] as Map<String, dynamic>),
      memberId: json['memberId'] as String,
      month: json['month'] as StatementMonth,
      name: json['name'] as String,
      paid: json['paid'] == null
          ? null
          : Money.fromJson(json['paid'] as Map<String, dynamic>),
      remaining: json['remaining'] == null
          ? null
          : Money.fromJson(json['remaining'] as Map<String, dynamic>),
      rule: json['rule'] == null
          ? null
          : CommissionRule.fromJson(json['rule'] as Map<String, dynamic>),
      share: Money.fromJson(json['share'] as Map<String, dynamic>),
      state: $enumDecode(_$StatementStateEnumMap, json['state']),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$StatementHeadToJson(StatementHead instance) =>
    <String, dynamic>{
      'active': instance.active,
      'allowed': instance.allowed,
      'blockedBy': instance.blockedBy,
      'collected': instance.collected,
      'memberId': instance.memberId,
      'month': instance.month,
      'name': instance.name,
      'paid': instance.paid,
      'remaining': instance.remaining,
      'rule': instance.rule,
      'share': instance.share,
      'state': instance.state,
      'version': instance.version,
    };

const _$StatementActionEnumMap = {
  StatementAction.approve: 'approve',
  StatementAction.pay: 'pay',
  StatementAction.reverse: 'reverse',
  StatementAction.showLive: 'show_live',
};

const _$StatementStateEnumMap = {
  StatementState.open: 'open',
  StatementState.ready: 'ready',
  StatementState.approved: 'approved',
  StatementState.partlyPaid: 'partly_paid',
  StatementState.paid: 'paid',
  StatementState.carried: 'carried',
};
