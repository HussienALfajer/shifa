// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'excess_as.dart';
import 'money.dart';

part 'invoice_reduction_excess.g.dart';

@JsonSerializable()
class InvoiceReductionExcess {
  const InvoiceReductionExcess({
    required this.amount,
    required this.asValue,
    required this.receiptId,
  });

  factory InvoiceReductionExcess.fromJson(Map<String, Object?> json) =>
      _$InvoiceReductionExcessFromJson(json);

  final Money amount;

  /// The name has been replaced because it contains a keyword. Original name: `as`.
  @JsonKey(name: 'as')
  final ExcessAs asValue;
  final String receiptId;

  Map<String, Object?> toJson() => _$InvoiceReductionExcessToJson(this);
}
