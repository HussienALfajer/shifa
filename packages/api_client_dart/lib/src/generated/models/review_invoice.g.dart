// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'review_invoice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReviewInvoice _$ReviewInvoiceFromJson(Map<String, dynamic> json) =>
    ReviewInvoice(
      id: json['id'] as String,
      number: json['number'] as String?,
      state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
    );

Map<String, dynamic> _$ReviewInvoiceToJson(ReviewInvoice instance) =>
    <String, dynamic>{
      'id': instance.id,
      'number': instance.number,
      'state': instance.state,
    };

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
