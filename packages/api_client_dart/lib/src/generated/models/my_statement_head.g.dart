// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_statement_head.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyStatementHead _$MyStatementHeadFromJson(Map<String, dynamic> json) =>
    MyStatementHead(
      month: json['month'] as StatementMonth,
      paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
      remaining: Money.fromJson(json['remaining'] as Map<String, dynamic>),
      share: Money.fromJson(json['share'] as Map<String, dynamic>),
      state: $enumDecode(_$StatementStateEnumMap, json['state']),
    );

Map<String, dynamic> _$MyStatementHeadToJson(MyStatementHead instance) =>
    <String, dynamic>{
      'month': instance.month,
      'paid': instance.paid,
      'remaining': instance.remaining,
      'share': instance.share,
      'state': instance.state,
    };

const _$StatementStateEnumMap = {
  StatementState.open: 'open',
  StatementState.ready: 'ready',
  StatementState.approved: 'approved',
  StatementState.partlyPaid: 'partly_paid',
  StatementState.paid: 'paid',
  StatementState.carried: 'carried',
};
