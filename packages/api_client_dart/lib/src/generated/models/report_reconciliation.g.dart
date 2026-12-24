// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_reconciliation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportReconciliation _$ReportReconciliationFromJson(
  Map<String, dynamic> json,
) => ReportReconciliation(
  collected: Money.fromJson(json['collected'] as Map<String, dynamic>),
  creditAdded: Money.fromJson(json['creditAdded'] as Map<String, dynamic>),
  creditRefunded: Money.fromJson(
    json['creditRefunded'] as Map<String, dynamic>,
  ),
  creditUsed: Money.fromJson(json['creditUsed'] as Map<String, dynamic>),
  difference: Money.fromJson(json['difference'] as Map<String, dynamic>),
  ok: json['ok'] as bool,
  received: Money.fromJson(json['received'] as Map<String, dynamic>),
  rounding: Money.fromJson(json['rounding'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReportReconciliationToJson(
  ReportReconciliation instance,
) => <String, dynamic>{
  'collected': instance.collected,
  'creditAdded': instance.creditAdded,
  'creditRefunded': instance.creditRefunded,
  'creditUsed': instance.creditUsed,
  'difference': instance.difference,
  'ok': instance.ok,
  'received': instance.received,
  'rounding': instance.rounding,
};
