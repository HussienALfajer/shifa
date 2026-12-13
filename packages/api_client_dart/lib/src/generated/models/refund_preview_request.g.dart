// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_preview_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundPreviewRequest _$RefundPreviewRequestFromJson(
  Map<String, dynamic> json,
) => RefundPreviewRequest(
  to: $enumDecode(_$RefundToEnumMap, json['to']),
  invoiceId: json['invoiceId'] as String?,
  lines: (json['lines'] as List<dynamic>?)
      ?.map((e) => RefundLineInput.fromJson(e as Map<String, dynamic>))
      .toList(),
  patientId: json['patientId'] as String?,
  receiptId: json['receiptId'] as String?,
);

Map<String, dynamic> _$RefundPreviewRequestToJson(
  RefundPreviewRequest instance,
) => <String, dynamic>{
  'invoiceId': ?instance.invoiceId,
  'lines': ?instance.lines,
  'patientId': ?instance.patientId,
  'receiptId': ?instance.receiptId,
  'to': instance.to,
};

const _$RefundToEnumMap = {RefundTo.cash: 'cash', RefundTo.credit: 'credit'};
