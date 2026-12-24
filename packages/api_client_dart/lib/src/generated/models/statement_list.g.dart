// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementList _$StatementListFromJson(Map<String, dynamic> json) =>
    StatementList(
      items: (json['items'] as List<dynamic>)
          .map((e) => StatementHead.fromJson(e as Map<String, dynamic>))
          .toList(),
      month: json['month'] as StatementMonth,
      months: (json['months'] as List<dynamic>)
          .map((e) => e as StatementMonth)
          .toList(),
      totals: StatementTotals.fromJson(json['totals'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$StatementListToJson(StatementList instance) =>
    <String, dynamic>{
      'items': instance.items,
      'month': instance.month,
      'months': instance.months,
      'totals': instance.totals,
    };
