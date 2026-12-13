// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'receipt_print_converted.g.dart';

@JsonSerializable()
class ReceiptPrintConverted {
  const ReceiptPrintConverted({required this.amount, required this.rate});

  factory ReceiptPrintConverted.fromJson(Map<String, Object?> json) =>
      _$ReceiptPrintConvertedFromJson(json);

  final Money amount;
  final String rate;

  Map<String, Object?> toJson() => _$ReceiptPrintConvertedToJson(this);
}
