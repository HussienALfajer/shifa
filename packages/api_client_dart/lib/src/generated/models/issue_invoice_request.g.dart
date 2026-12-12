// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'issue_invoice_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IssueInvoiceRequest _$IssueInvoiceRequestFromJson(Map<String, dynamic> json) =>
    IssueInvoiceRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      expectVersion: (json['expectVersion'] as num).toInt(),
    );

Map<String, dynamic> _$IssueInvoiceRequestToJson(
  IssueInvoiceRequest instance,
) => <String, dynamic>{
  'commandId': instance.commandId,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'expectVersion': instance.expectVersion,
};
