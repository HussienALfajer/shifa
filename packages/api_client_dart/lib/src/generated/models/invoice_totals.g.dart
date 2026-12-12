// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_totals.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceTotals _$InvoiceTotalsFromJson(Map<String, dynamic> json) =>
    InvoiceTotals(
      balance: Money.fromJson(json['balance'] as Map<String, dynamic>),
      baseTotal: json['baseTotal'] == null
          ? null
          : Money.fromJson(json['baseTotal'] as Map<String, dynamic>),
      discount: Money.fromJson(json['discount'] as Map<String, dynamic>),
      paid: Money.fromJson(json['paid'] as Map<String, dynamic>),
      subtotal: Money.fromJson(json['subtotal'] as Map<String, dynamic>),
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$InvoiceTotalsToJson(InvoiceTotals instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'baseTotal': instance.baseTotal,
      'discount': instance.discount,
      'paid': instance.paid,
      'subtotal': instance.subtotal,
      'total': instance.total,
    };
