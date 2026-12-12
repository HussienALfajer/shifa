// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_payment.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoicePayment _$InvoicePaymentFromJson(Map<String, dynamic> json) =>
    InvoicePayment(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      at: DateTime.parse(json['at'] as String),
      kind: $enumDecode(_$InvoicePaymentKindEnumMap, json['kind']),
      number: json['number'] as String?,
      receiptId: json['receiptId'] as String,
    );

Map<String, dynamic> _$InvoicePaymentToJson(InvoicePayment instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'at': instance.at.toIso8601String(),
      'kind': instance.kind,
      'number': instance.number,
      'receiptId': instance.receiptId,
    };

const _$InvoicePaymentKindEnumMap = {
  InvoicePaymentKind.payment: 'payment',
  InvoicePaymentKind.deposit: 'deposit',
  InvoicePaymentKind.refund: 'refund',
  InvoicePaymentKind.creditApplied: 'credit_applied',
};
