// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_invoice_ref.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenInvoiceRef _$OpenInvoiceRefFromJson(Map<String, dynamic> json) =>
    OpenInvoiceRef(
      balance: Money.fromJson(json['balance'] as Map<String, dynamic>),
      id: json['id'] as String,
      number: json['number'] as String?,
    );

Map<String, dynamic> _$OpenInvoiceRefToJson(OpenInvoiceRef instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'id': instance.id,
      'number': instance.number,
    };
