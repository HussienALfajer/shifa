// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'refund_line_input.dart';
import 'refund_to.dart';

part 'refund_preview_request.g.dart';

@JsonSerializable()
class RefundPreviewRequest {
  const RefundPreviewRequest({
    required this.to,
    this.invoiceId,
    this.lines,
    this.patientId,
    this.receiptId,
  });

  factory RefundPreviewRequest.fromJson(Map<String, Object?> json) =>
      _$RefundPreviewRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? invoiceId;
  @JsonKey(includeIfNull: false)
  final List<RefundLineInput>? lines;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  @JsonKey(includeIfNull: false)
  final String? receiptId;
  final RefundTo to;

  Map<String, Object?> toJson() => _$RefundPreviewRequestToJson(this);
}
