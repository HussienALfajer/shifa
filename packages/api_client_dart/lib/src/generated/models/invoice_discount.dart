// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_kind.dart';
import 'money.dart';

part 'invoice_discount.g.dart';

@JsonSerializable()
class InvoiceDiscount {
  const InvoiceDiscount({
    required this.amount,
    required this.kind,
    required this.value,
  });

  factory InvoiceDiscount.fromJson(Map<String, Object?> json) =>
      _$InvoiceDiscountFromJson(json);

  final Money amount;
  final DiscountKind kind;
  final String value;

  Map<String, Object?> toJson() => _$InvoiceDiscountToJson(this);
}
