// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'void_reason_code.dart';

part 'invoice_voided.g.dart';

@JsonSerializable()
class InvoiceVoided {
  const InvoiceVoided({
    required this.at,
    required this.byName,
    required this.note,
    required this.reasonCode,
    required this.replacedById,
  });

  factory InvoiceVoided.fromJson(Map<String, Object?> json) =>
      _$InvoiceVoidedFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final String? note;
  final VoidReasonCode reasonCode;
  @JsonKey(includeIfNull: true)
  final String? replacedById;

  Map<String, Object?> toJson() => _$InvoiceVoidedToJson(this);
}
