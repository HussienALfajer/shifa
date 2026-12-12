// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'open_invoice_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OpenInvoiceRequest _$OpenInvoiceRequestFromJson(Map<String, dynamic> json) =>
    OpenInvoiceRequest(
      branchId: json['branchId'] as String,
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      doctorMemberId: json['doctorMemberId'] as String,
      patientId: json['patientId'] as String,
      appointmentId: json['appointmentId'] as String?,
    );

Map<String, dynamic> _$OpenInvoiceRequestToJson(OpenInvoiceRequest instance) =>
    <String, dynamic>{
      'appointmentId': ?instance.appointmentId,
      'branchId': instance.branchId,
      'commandId': instance.commandId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'doctorMemberId': instance.doctorMemberId,
      'patientId': instance.patientId,
    };
