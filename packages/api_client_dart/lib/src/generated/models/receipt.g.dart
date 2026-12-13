// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Receipt _$ReceiptFromJson(Map<String, dynamic> json) => Receipt(
  allocations: (json['allocations'] as List<dynamic>)
      .map((e) => ReceiptAllocation.fromJson(e as Map<String, dynamic>))
      .toList(),
  at: DateTime.parse(json['at'] as String),
  branchId: json['branchId'] as String,
  cashierName: json['cashierName'] as String?,
  copy: json['copy'] as bool,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  id: json['id'] as String,
  invoiceIds: (json['invoiceIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  kind: $enumDecode(_$ReceiptKindEnumMap, json['kind']),
  lines: (json['lines'] as List<dynamic>)
      .map((e) => ReceiptLine.fromJson(e as Map<String, dynamic>))
      .toList(),
  number: json['number'] as String?,
  offline: json['offline'] as bool,
  patientId: json['patientId'] as String,
  provisionalNumber: (json['provisionalNumber'] as num?)?.toInt(),
  reasonCode: $enumDecodeNullable(
    _$RefundReasonCodeEnumMap,
    json['reasonCode'],
  ),
  refundsReceiptId: json['refundsReceiptId'] as String?,
  rounding: json['rounding'] == null
      ? null
      : Money.fromJson(json['rounding'] as Map<String, dynamic>),
  sessionId: json['sessionId'] as String?,
  toCredit: json['toCredit'] == null
      ? null
      : Money.fromJson(json['toCredit'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ReceiptToJson(Receipt instance) => <String, dynamic>{
  'allocations': instance.allocations,
  'at': instance.at.toIso8601String(),
  'branchId': instance.branchId,
  'cashierName': instance.cashierName,
  'copy': instance.copy,
  'currency': instance.currency,
  'id': instance.id,
  'invoiceIds': instance.invoiceIds,
  'kind': instance.kind,
  'lines': instance.lines,
  'number': instance.number,
  'offline': instance.offline,
  'patientId': instance.patientId,
  'provisionalNumber': instance.provisionalNumber,
  'reasonCode': instance.reasonCode,
  'refundsReceiptId': instance.refundsReceiptId,
  'rounding': instance.rounding,
  'sessionId': instance.sessionId,
  'toCredit': instance.toCredit,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$ReceiptKindEnumMap = {
  ReceiptKind.payment: 'payment',
  ReceiptKind.deposit: 'deposit',
  ReceiptKind.refund: 'refund',
};

const _$RefundReasonCodeEnumMap = {
  RefundReasonCode.notProvided: 'not_provided',
  RefundReasonCode.wrongCharge: 'wrong_charge',
  RefundReasonCode.patientRequest: 'patient_request',
  RefundReasonCode.other: 'other',
};
