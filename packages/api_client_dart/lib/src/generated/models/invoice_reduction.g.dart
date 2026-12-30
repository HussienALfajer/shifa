// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_reduction.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceReduction _$InvoiceReductionFromJson(Map<String, dynamic> json) =>
    InvoiceReduction(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      excess: json['excess'] == null
          ? null
          : InvoiceReductionExcess.fromJson(
              json['excess'] as Map<String, dynamic>,
            ),
      id: json['id'] as String,
      invoiceId: json['invoiceId'] as String,
      lines: (json['lines'] as List<dynamic>)
          .map((e) => InvoiceReductionLine.fromJson(e as Map<String, dynamic>))
          .toList(),
      number: (json['number'] as num).toInt(),
      reason: json['reason'] as String,
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$InvoiceReductionToJson(InvoiceReduction instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'excess': instance.excess,
      'id': instance.id,
      'invoiceId': instance.invoiceId,
      'lines': instance.lines,
      'number': instance.number,
      'reason': instance.reason,
      'total': instance.total,
    };
