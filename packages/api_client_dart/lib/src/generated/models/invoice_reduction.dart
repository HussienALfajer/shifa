// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice_reduction_excess.dart';
import 'invoice_reduction_line.dart';
import 'money.dart';

part 'invoice_reduction.g.dart';

@JsonSerializable()
class InvoiceReduction {
  const InvoiceReduction({
    required this.at,
    required this.byName,
    required this.excess,
    required this.id,
    required this.invoiceId,
    required this.lines,
    required this.number,
    required this.reason,
    required this.total,
  });

  factory InvoiceReduction.fromJson(Map<String, Object?> json) =>
      _$InvoiceReductionFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final InvoiceReductionExcess? excess;
  final String id;
  final String invoiceId;
  final List<InvoiceReductionLine> lines;
  final int number;
  final String reason;
  final Money total;

  Map<String, Object?> toJson() => _$InvoiceReductionToJson(this);
}
