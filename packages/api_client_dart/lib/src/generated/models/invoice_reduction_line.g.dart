// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_reduction_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceReductionLine _$InvoiceReductionLineFromJson(
  Map<String, dynamic> json,
) => InvoiceReductionLine(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  lineId: json['lineId'] as String,
  units: (json['units'] as num).toInt(),
);

Map<String, dynamic> _$InvoiceReductionLineToJson(
  InvoiceReductionLine instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'lineId': instance.lineId,
  'units': instance.units,
};
