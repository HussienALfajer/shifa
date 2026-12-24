// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementLine _$StatementLineFromJson(Map<String, dynamic> json) =>
    StatementLine(
      collected: Money.fromJson(json['collected'] as Map<String, dynamic>),
      invoiceId: json['invoiceId'] as String,
      labCost: Money.fromJson(json['labCost'] as Map<String, dynamic>),
      onValue: json['on'] as String,
      own: Money.fromJson(json['own'] as Map<String, dynamic>),
      patientName: json['patientName'] as String?,
      pct: json['pct'] as String?,
      receiptId: json['receiptId'] as String,
      service: json['service'] as String,
      share: Money.fromJson(json['share'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$StatementLineToJson(StatementLine instance) =>
    <String, dynamic>{
      'collected': instance.collected,
      'invoiceId': instance.invoiceId,
      'labCost': instance.labCost,
      'on': instance.onValue,
      'own': instance.own,
      'patientName': instance.patientName,
      'pct': instance.pct,
      'receiptId': instance.receiptId,
      'service': instance.service,
      'share': instance.share,
    };
