// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_line_converted.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceLineConverted _$InvoiceLineConvertedFromJson(
  Map<String, dynamic> json,
) => InvoiceLineConverted(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  rate: json['rate'] as String,
  rateId: json['rateId'] as String,
);

Map<String, dynamic> _$InvoiceLineConvertedToJson(
  InvoiceLineConverted instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'rate': instance.rate,
  'rateId': instance.rateId,
};
