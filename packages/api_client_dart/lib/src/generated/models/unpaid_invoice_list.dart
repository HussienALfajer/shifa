// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'unpaid_invoice_item.dart';

part 'unpaid_invoice_list.g.dart';

@JsonSerializable()
class UnpaidInvoiceList {
  const UnpaidInvoiceList({required this.items});

  factory UnpaidInvoiceList.fromJson(Map<String, Object?> json) =>
      _$UnpaidInvoiceListFromJson(json);

  final List<UnpaidInvoiceItem> items;

  Map<String, Object?> toJson() => _$UnpaidInvoiceListToJson(this);
}
