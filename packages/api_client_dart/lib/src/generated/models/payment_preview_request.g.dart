// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_preview_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentPreviewRequest _$PaymentPreviewRequestFromJson(
  Map<String, dynamic> json,
) => PaymentPreviewRequest(
  changeCurrencies: (json['changeCurrencies'] as List<dynamic>)
      .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
      .toList(),
  invoiceIds: (json['invoiceIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
  tenders: (json['tenders'] as List<dynamic>)
      .map((e) => PaymentTender.fromJson(e as Map<String, dynamic>))
      .toList(),
  kind: $enumDecodeNullable(_$ReceiptKindEnumMap, json['kind']),
  patientId: json['patientId'] as String?,
  residue: $enumDecodeNullable(_$ResidueChoiceEnumMap, json['residue']),
  useCredit: json['useCredit'] as CreditMinor?,
);

Map<String, dynamic> _$PaymentPreviewRequestToJson(
  PaymentPreviewRequest instance,
) => <String, dynamic>{
  'changeCurrencies': instance.changeCurrencies,
  'invoiceIds': instance.invoiceIds,
  'kind': ?instance.kind,
  'patientId': ?instance.patientId,
  'residue': ?instance.residue,
  'tenders': instance.tenders,
  'useCredit': ?instance.useCredit,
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

const _$ResidueChoiceEnumMap = {
  ResidueChoice.rounding: 'rounding',
  ResidueChoice.credit: 'credit',
};
