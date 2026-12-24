// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_totals.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementTotals _$StatementTotalsFromJson(Map<String, dynamic> json) =>
    StatementTotals(
      awaiting: Money.fromJson(json['awaiting'] as Map<String, dynamic>),
      paid: json['paid'] == null
          ? null
          : Money.fromJson(json['paid'] as Map<String, dynamic>),
      remaining: json['remaining'] == null
          ? null
          : Money.fromJson(json['remaining'] as Map<String, dynamic>),
      share: Money.fromJson(json['share'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$StatementTotalsToJson(StatementTotals instance) =>
    <String, dynamic>{
      'awaiting': instance.awaiting,
      'paid': instance.paid,
      'remaining': instance.remaining,
      'share': instance.share,
    };
