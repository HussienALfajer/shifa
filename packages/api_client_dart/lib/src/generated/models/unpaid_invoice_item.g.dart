// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unpaid_invoice_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnpaidInvoiceItem _$UnpaidInvoiceItemFromJson(Map<String, dynamic> json) =>
    UnpaidInvoiceItem(
      balance: Money.fromJson(json['balance'] as Map<String, dynamic>),
      createdAt: DateTime.parse(json['createdAt'] as String),
      doctor: InvoiceDoctor.fromJson(json['doctor'] as Map<String, dynamic>),
      equivalents: Equivalents.fromJson(
        json['equivalents'] as Map<String, dynamic>,
      ),
      id: json['id'] as String,
      number: json['number'] as String?,
      patient: InvoicePatient.fromJson(json['patient'] as Map<String, dynamic>),
      state: $enumDecode(_$InvoiceStateEnumMap, json['state']),
    );

Map<String, dynamic> _$UnpaidInvoiceItemToJson(UnpaidInvoiceItem instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'createdAt': instance.createdAt.toIso8601String(),
      'doctor': instance.doctor,
      'equivalents': instance.equivalents,
      'id': instance.id,
      'number': instance.number,
      'patient': instance.patient,
      'state': instance.state,
    };

const _$InvoiceStateEnumMap = {
  InvoiceState.draft: 'draft',
  InvoiceState.issued: 'issued',
  InvoiceState.partlyPaid: 'partly_paid',
  InvoiceState.paid: 'paid',
  InvoiceState.voided: 'voided',
};
