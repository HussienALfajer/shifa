// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'invoice_line_converted.g.dart';

@JsonSerializable()
class InvoiceLineConverted {
  const InvoiceLineConverted({
    required this.amount,
    required this.rate,
    required this.rateId,
  });

  factory InvoiceLineConverted.fromJson(Map<String, Object?> json) =>
      _$InvoiceLineConvertedFromJson(json);

  final Money amount;
  final String rate;
  final String rateId;

  Map<String, Object?> toJson() => _$InvoiceLineConvertedToJson(this);
}
