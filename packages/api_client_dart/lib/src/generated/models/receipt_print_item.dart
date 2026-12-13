// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';
import 'receipt_print_converted.dart';

part 'receipt_print_item.g.dart';

@JsonSerializable()
class ReceiptPrintItem {
  const ReceiptPrintItem({
    required this.amount,
    required this.converted,
    required this.name,
  });

  factory ReceiptPrintItem.fromJson(Map<String, Object?> json) =>
      _$ReceiptPrintItemFromJson(json);

  final Money amount;
  @JsonKey(includeIfNull: true)
  final ReceiptPrintConverted? converted;
  final String name;

  Map<String, Object?> toJson() => _$ReceiptPrintItemToJson(this);
}
