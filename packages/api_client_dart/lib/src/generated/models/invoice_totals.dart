// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'invoice_totals.g.dart';

@JsonSerializable()
class InvoiceTotals {
  const InvoiceTotals({
    required this.balance,
    required this.baseTotal,
    required this.discount,
    required this.paid,
    required this.subtotal,
    required this.total,
  });

  factory InvoiceTotals.fromJson(Map<String, Object?> json) =>
      _$InvoiceTotalsFromJson(json);

  final Money balance;
  @JsonKey(includeIfNull: true)
  final Money? baseTotal;
  final Money discount;
  final Money paid;
  final Money subtotal;
  final Money total;

  Map<String, Object?> toJson() => _$InvoiceTotalsToJson(this);
}
