// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'amount_minor.dart';
import 'discount_input.dart';
import 'invoice_line_source.dart';

part 'invoice_line_input.g.dart';

@JsonSerializable()
class InvoiceLineInput {
  const InvoiceLineInput({
    required this.quantity,
    required this.serviceId,
    this.discount,
    this.id,
    this.labCost,
    this.source,
  });

  factory InvoiceLineInput.fromJson(Map<String, Object?> json) =>
      _$InvoiceLineInputFromJson(json);

  @JsonKey(includeIfNull: false)
  final DiscountInput? discount;
  @JsonKey(includeIfNull: false)
  final String? id;
  @JsonKey(includeIfNull: false)
  final AmountMinor? labCost;
  final int quantity;
  final String serviceId;
  @JsonKey(includeIfNull: false)
  final InvoiceLineSource? source;

  Map<String, Object?> toJson() => _$InvoiceLineInputToJson(this);
}
