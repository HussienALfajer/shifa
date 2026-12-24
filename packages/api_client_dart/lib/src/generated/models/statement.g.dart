// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Statement _$StatementFromJson(Map<String, dynamic> json) => Statement(
  active: json['active'] as bool,
  adjustments: (json['adjustments'] as List<dynamic>)
      .map((e) => StatementAdjustment.fromJson(e as Map<String, dynamic>))
      .toList(),
  allowed: (json['allowed'] as List<dynamic>)
      .map((e) => $enumDecode(_$StatementActionEnumMap, e))
      .toList(),
  approval: json['approval'] == null
      ? null
      : StatementApproval.fromJson(json['approval'] as Map<String, dynamic>),
  blockedBy: json['blockedBy'] as StatementMonth?,
  checks: json['checks'] == null
      ? null
      : StatementChecks.fromJson(json['checks'] as Map<String, dynamic>),
  collected: Money.fromJson(json['collected'] as Map<String, dynamic>),
  ladder: StatementLadder.fromJson(json['ladder'] as Map<String, dynamic>),
  lineCount: (json['lineCount'] as num).toInt(),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => StatementLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  liveForDoctor: json['liveForDoctor'] as bool,
  memberId: json['memberId'] as String,
  month: json['month'] as StatementMonth,
  name: json['name'] as String,
  nextCursor: json['nextCursor'] as String?,
  paid: json['paid'] == null
      ? null
      : Money.fromJson(json['paid'] as Map<String, dynamic>),
  payouts: (json['payouts'] as List<dynamic>?)
      ?.map((e) => Payout.fromJson(e as Map<String, dynamic>))
      .toList(),
  remaining: json['remaining'] == null
      ? null
      : Money.fromJson(json['remaining'] as Map<String, dynamic>),
  rule: json['rule'] == null
      ? null
      : CommissionRule.fromJson(json['rule'] as Map<String, dynamic>),
  rules: (json['rules'] as List<dynamic>)
      .map((e) => CommissionRule.fromJson(e as Map<String, dynamic>))
      .toList(),
  share: Money.fromJson(json['share'] as Map<String, dynamic>),
  state: $enumDecode(_$StatementStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
);

Map<String, dynamic> _$StatementToJson(Statement instance) => <String, dynamic>{
  'active': instance.active,
  'adjustments': instance.adjustments,
  'allowed': instance.allowed,
  'approval': instance.approval,
  'blockedBy': instance.blockedBy,
  'checks': instance.checks,
  'collected': instance.collected,
  'ladder': instance.ladder,
  'lineCount': instance.lineCount,
  'lines': instance.lines,
  'liveForDoctor': instance.liveForDoctor,
  'memberId': instance.memberId,
  'month': instance.month,
  'name': instance.name,
  'nextCursor': instance.nextCursor,
  'paid': instance.paid,
  'payouts': instance.payouts,
  'remaining': instance.remaining,
  'rule': instance.rule,
  'rules': instance.rules,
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
