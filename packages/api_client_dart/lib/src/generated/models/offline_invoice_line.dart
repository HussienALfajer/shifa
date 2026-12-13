// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_input.dart';

part 'offline_invoice_line.g.dart';

@JsonSerializable()
class OfflineInvoiceLine {
  const OfflineInvoiceLine({
    required this.quantity,
    required this.serviceId,
    required this.unitPrice,
    this.discount,
  });

  factory OfflineInvoiceLine.fromJson(Map<String, Object?> json) =>
      _$OfflineInvoiceLineFromJson(json);

  @JsonKey(includeIfNull: false)
  final DiscountInput? discount;
  final int quantity;
  final String serviceId;
  final String unitPrice;

  Map<String, Object?> toJson() => _$OfflineInvoiceLineToJson(this);
}
