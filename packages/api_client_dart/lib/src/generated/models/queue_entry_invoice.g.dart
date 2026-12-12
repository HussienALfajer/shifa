// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_entry_invoice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueEntryInvoice _$QueueEntryInvoiceFromJson(Map<String, dynamic> json) =>
    QueueEntryInvoice(
      id: json['id'] as String,
      number: json['number'] as String?,
      state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
    );

Map<String, dynamic> _$QueueEntryInvoiceToJson(QueueEntryInvoice instance) =>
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
