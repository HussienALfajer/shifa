// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'unpaid_invoice_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UnpaidInvoiceList _$UnpaidInvoiceListFromJson(Map<String, dynamic> json) =>
    UnpaidInvoiceList(
      items: (json['items'] as List<dynamic>)
          .map((e) => UnpaidInvoiceItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$UnpaidInvoiceListToJson(UnpaidInvoiceList instance) =>
    <String, dynamic>{'items': instance.items};
