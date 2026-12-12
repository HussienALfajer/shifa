// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'invoice_print_line.g.dart';

@JsonSerializable()
class InvoicePrintLine {
  const InvoicePrintLine({
    required this.discount,
    required this.name,
    required this.quantity,
    required this.total,
    required this.unitPrice,
  });

  factory InvoicePrintLine.fromJson(Map<String, Object?> json) =>
      _$InvoicePrintLineFromJson(json);

  @JsonKey(includeIfNull: true)
  final Money? discount;
  final String name;
  final int quantity;
  final Money total;
  final Money unitPrice;

  Map<String, Object?> toJson() => _$InvoicePrintLineToJson(this);
}
