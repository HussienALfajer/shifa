// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'receipt_allocation.g.dart';

@JsonSerializable()
class ReceiptAllocation {
  const ReceiptAllocation({
    required this.amount,
    required this.invoiceId,
    required this.lineId,
  });

  factory ReceiptAllocation.fromJson(Map<String, Object?> json) =>
      _$ReceiptAllocationFromJson(json);

  final Money amount;
  final String invoiceId;
  final String lineId;

  Map<String, Object?> toJson() => _$ReceiptAllocationToJson(this);
}
