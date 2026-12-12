// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'issue_invoice_request.g.dart';

@JsonSerializable()
class IssueInvoiceRequest {
  const IssueInvoiceRequest({
    required this.commandId,
    required this.deviceTime,
    required this.expectVersion,
  });

  factory IssueInvoiceRequest.fromJson(Map<String, Object?> json) =>
      _$IssueInvoiceRequestFromJson(json);

  final String commandId;
  final DateTime deviceTime;
  final int expectVersion;

  Map<String, Object?> toJson() => _$IssueInvoiceRequestToJson(this);
}
