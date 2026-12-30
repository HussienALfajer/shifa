// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_invoice_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenInvoiceItem _$OpenInvoiceItemFromJson(Map<String, dynamic> json) =>
    OpenInvoiceItem(
      balance: Money.fromJson(json['balance'] as Map<String, dynamic>),
      doctor: OpenInvoiceDoctor.fromJson(
        json['doctor'] as Map<String, dynamic>,
      ),
      id: json['id'] as String,
      issuedAt: json['issuedAt'] == null
          ? null
          : DateTime.parse(json['issuedAt'] as String),
      number: json['number'] as String?,
      planName: json['planName'] as String?,
      state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OpenInvoiceItemToJson(OpenInvoiceItem instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'doctor': instance.doctor,
      'id': instance.id,
      'issuedAt': instance.issuedAt?.toIso8601String(),
      'number': instance.number,
      'planName': instance.planName,
      'state': instance.state,
      'total': instance.total,
    };

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
