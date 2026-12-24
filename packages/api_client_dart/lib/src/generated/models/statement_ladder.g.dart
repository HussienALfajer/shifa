// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_ladder.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementLadder _$StatementLadderFromJson(Map<String, dynamic> json) =>
    StatementLadder(
      adjustments: Money.fromJson(json['adjustments'] as Map<String, dynamic>),
      afterLab: Money.fromJson(json['afterLab'] as Map<String, dynamic>),
      carriedIn: Money.fromJson(json['carriedIn'] as Map<String, dynamic>),
      carriedOut: Money.fromJson(json['carriedOut'] as Map<String, dynamic>),
      collected: Money.fromJson(json['collected'] as Map<String, dynamic>),
      labCost: Money.fromJson(json['labCost'] as Map<String, dynamic>),
      own: Money.fromJson(json['own'] as Map<String, dynamic>),
      pct: json['pct'] as String?,
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$StatementLadderToJson(StatementLadder instance) =>
    <String, dynamic>{
      'adjustments': instance.adjustments,
      'afterLab': instance.afterLab,
      'carriedIn': instance.carriedIn,
      'carriedOut': instance.carriedOut,
      'collected': instance.collected,
      'labCost': instance.labCost,
      'own': instance.own,
      'pct': instance.pct,
      'total': instance.total,
    };
