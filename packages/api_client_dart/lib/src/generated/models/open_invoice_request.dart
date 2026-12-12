// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'open_invoice_request.g.dart';

@JsonSerializable()
class OpenInvoiceRequest {
  const OpenInvoiceRequest({
    required this.branchId,
    required this.commandId,
    required this.deviceTime,
    required this.doctorMemberId,
    required this.patientId,
    this.appointmentId,
  });

  factory OpenInvoiceRequest.fromJson(Map<String, Object?> json) =>
      _$OpenInvoiceRequestFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? appointmentId;
  final String branchId;
  final String commandId;
  final DateTime deviceTime;
  final String doctorMemberId;
  final String patientId;

  Map<String, Object?> toJson() => _$OpenInvoiceRequestToJson(this);
}
