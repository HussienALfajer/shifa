// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'void_reason_code.dart';

part 'void_invoice_request.g.dart';

@JsonSerializable()
class VoidInvoiceRequest {
  const VoidInvoiceRequest({
    required this.expectVersion,
    required this.reasonCode,
    this.note,
    this.reopenWithLines,
  });

  factory VoidInvoiceRequest.fromJson(Map<String, Object?> json) =>
      _$VoidInvoiceRequestFromJson(json);

  final int expectVersion;
  @JsonKey(includeIfNull: false)
  final String? note;
  final VoidReasonCode reasonCode;
  @JsonKey(includeIfNull: false)
  final bool? reopenWithLines;

  Map<String, Object?> toJson() => _$VoidInvoiceRequestToJson(this);
}
