// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice.dart';

part 'invoice_void_result.g.dart';

@JsonSerializable()
class InvoiceVoidResult {
  const InvoiceVoidResult({required this.invoice, required this.replacement});

  factory InvoiceVoidResult.fromJson(Map<String, Object?> json) =>
      _$InvoiceVoidResultFromJson(json);

  final Invoice invoice;
  @JsonKey(includeIfNull: true)
  final Invoice? replacement;

  Map<String, Object?> toJson() => _$InvoiceVoidResultToJson(this);
}
