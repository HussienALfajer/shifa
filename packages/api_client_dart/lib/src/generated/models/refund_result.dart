// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'invoice.dart';
import 'receipt.dart';

part 'refund_result.g.dart';

@JsonSerializable()
class RefundResult {
  const RefundResult({required this.invoice, required this.receipt});

  factory RefundResult.fromJson(Map<String, Object?> json) =>
      _$RefundResultFromJson(json);

  @JsonKey(includeIfNull: true)
  final Invoice? invoice;
  final Receipt receipt;

  Map<String, Object?> toJson() => _$RefundResultToJson(this);
}
