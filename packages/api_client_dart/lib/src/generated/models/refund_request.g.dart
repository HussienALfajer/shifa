// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundRequest _$RefundRequestFromJson(Map<String, dynamic> json) =>
    RefundRequest(
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      reasonCode: $enumDecode(_$RefundReasonCodeEnumMap, json['reasonCode']),
      to: $enumDecode(_$RefundToEnumMap, json['to']),
      invoiceId: json['invoiceId'] as String?,
      lines: (json['lines'] as List<dynamic>?)
          ?.map((e) => RefundLineInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      note: json['note'] as String?,
      patientId: json['patientId'] as String?,
      receiptId: json['receiptId'] as String?,
    );

Map<String, dynamic> _$RefundRequestToJson(RefundRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'invoiceId': ?instance.invoiceId,
      'lines': ?instance.lines,
      'note': ?instance.note,
      'patientId': ?instance.patientId,
      'reasonCode': instance.reasonCode,
      'receiptId': ?instance.receiptId,
      'to': instance.to,
    };

const _$RefundReasonCodeEnumMap = {
  RefundReasonCode.notProvided: 'not_provided',
  RefundReasonCode.wrongCharge: 'wrong_charge',
  RefundReasonCode.patientRequest: 'patient_request',
  RefundReasonCode.other: 'other',
};

const _$RefundToEnumMap = {RefundTo.cash: 'cash', RefundTo.credit: 'credit'};
