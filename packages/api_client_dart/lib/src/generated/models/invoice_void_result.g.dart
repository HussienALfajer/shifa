// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'invoice_void_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InvoiceVoidResult _$InvoiceVoidResultFromJson(Map<String, dynamic> json) =>
    InvoiceVoidResult(
      invoice: Invoice.fromJson(json['invoice'] as Map<String, dynamic>),
      replacement: json['replacement'] == null
          ? null
          : Invoice.fromJson(json['replacement'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$InvoiceVoidResultToJson(InvoiceVoidResult instance) =>
    <String, dynamic>{
      'invoice': instance.invoice,
      'replacement': instance.replacement,
    };
