// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'discount_input.dart';
import 'discount_reason_code.dart';
import 'invoice_line_input.dart';

part 'update_invoice_request.g.dart';

@JsonSerializable()
class UpdateInvoiceRequest {
  const UpdateInvoiceRequest({
    required this.expectVersion,
    required this.lines,
    this.discount,
    this.discountReasonCode,
  });

  factory UpdateInvoiceRequest.fromJson(Map<String, Object?> json) =>
      _$UpdateInvoiceRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final DiscountInput? discount;
  @JsonKey(includeIfNull: false)
  final DiscountReasonCode? discountReasonCode;
  final int expectVersion;
  final List<InvoiceLineInput> lines;

  Map<String, Object?> toJson() => _$UpdateInvoiceRequestToJson(this);
}
