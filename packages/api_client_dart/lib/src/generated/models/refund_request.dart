// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'refund_line_input.dart';
import 'refund_reason_code.dart';
import 'refund_to.dart';

part 'refund_request.g.dart';

@JsonSerializable()
class RefundRequest {
  const RefundRequest({
    required this.commandId,
    required this.deviceTime,
    required this.reasonCode,
    required this.to,
    this.invoiceId,
    this.lines,
    this.note,
    this.patientId,
    this.receiptId,
  });

  factory RefundRequest.fromJson(Map<String, Object?> json) =>
      _$RefundRequestFromJson(json);

  final String commandId;
  final DateTime deviceTime;
  @JsonKey(includeIfNull: false)
  final String? invoiceId;
  @JsonKey(includeIfNull: false)
  final List<RefundLineInput>? lines;
  @JsonKey(includeIfNull: false)
  final String? note;
  @JsonKey(includeIfNull: false)
  final String? patientId;
  final RefundReasonCode reasonCode;
  @JsonKey(includeIfNull: false)
  final String? receiptId;
  final RefundTo to;

  Map<String, Object?> toJson() => _$RefundRequestToJson(this);
}
