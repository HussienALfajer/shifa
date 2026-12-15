// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'money.dart';

part 'open_invoice_ref.g.dart';

@JsonSerializable()
class OpenInvoiceRef {
  const OpenInvoiceRef({
    required this.balance,
    required this.branchId,
    required this.branchName,
    required this.id,
    required this.number,
  });

  factory OpenInvoiceRef.fromJson(Map<String, Object?> json) =>
      _$OpenInvoiceRefFromJson(json);

  final Money balance;
  final String branchId;
  final String branchName;
  final String id;
  @JsonKey(includeIfNull: true)
  final String? number;

  Map<String, Object?> toJson() => _$OpenInvoiceRefToJson(this);
}
