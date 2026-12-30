// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'invoice_reduction_line.g.dart';

@JsonSerializable()
class InvoiceReductionLine {
  const InvoiceReductionLine({
    required this.amount,
    required this.lineId,
    required this.units,
  });

  factory InvoiceReductionLine.fromJson(Map<String, Object?> json) =>
      _$InvoiceReductionLineFromJson(json);

  final Money amount;
  final String lineId;
  final int units;

  Map<String, Object?> toJson() => _$InvoiceReductionLineToJson(this);
}
