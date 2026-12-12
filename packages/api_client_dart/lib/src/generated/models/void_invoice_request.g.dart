// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'void_invoice_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VoidInvoiceRequest _$VoidInvoiceRequestFromJson(Map<String, dynamic> json) =>
    VoidInvoiceRequest(
      expectVersion: (json['expectVersion'] as num).toInt(),
      reasonCode: $enumDecode(_$VoidReasonCodeEnumMap, json['reasonCode']),
      note: json['note'] as String?,
      reopenWithLines: json['reopenWithLines'] as bool?,
    );

Map<String, dynamic> _$VoidInvoiceRequestToJson(VoidInvoiceRequest instance) =>
    <String, dynamic>{
      'expectVersion': instance.expectVersion,
      'note': ?instance.note,
      'reasonCode': instance.reasonCode,
      'reopenWithLines': ?instance.reopenWithLines,
    };

const _$VoidReasonCodeEnumMap = {
  VoidReasonCode.wrongService: 'wrong_service',
  VoidReasonCode.wrongPatient: 'wrong_patient',
  VoidReasonCode.wrongDoctor: 'wrong_doctor',
  VoidReasonCode.duplicate: 'duplicate',
  VoidReasonCode.other: 'other',
};
