// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_reduction_excess.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceReductionExcess _$InvoiceReductionExcessFromJson(
  Map<String, dynamic> json,
) => InvoiceReductionExcess(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  asValue: $enumDecode(_$ExcessAsEnumMap, json['as']),
  receiptId: json['receiptId'] as String,
);

Map<String, dynamic> _$InvoiceReductionExcessToJson(
  InvoiceReductionExcess instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'as': instance.asValue,
  'receiptId': instance.receiptId,
};

const _$ExcessAsEnumMap = {
  ExcessAs.refund: 'refund',
  ExcessAs.credit: 'credit',
};
