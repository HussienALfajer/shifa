// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentRequest _$PaymentRequestFromJson(Map<String, dynamic> json) =>
    PaymentRequest(
      changeCurrencies: (json['changeCurrencies'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      commandId: json['commandId'] as String,
      deviceTime: DateTime.parse(json['deviceTime'] as String),
      invoiceIds: (json['invoiceIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      kind: $enumDecode(_$ReceiptKindEnumMap, json['kind']),
      ratesSeen: (json['ratesSeen'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      tenders: (json['tenders'] as List<dynamic>)
          .map((e) => PaymentTender.fromJson(e as Map<String, dynamic>))
          .toList(),
      allocation: (json['allocation'] as List<dynamic>?)
          ?.map((e) => AllocationInput.fromJson(e as Map<String, dynamic>))
          .toList(),
      patientId: json['patientId'] as String?,
      residue: $enumDecodeNullable(_$ResidueChoiceEnumMap, json['residue']),
      useCredit: json['useCredit'] as CreditMinor?,
    );

Map<String, dynamic> _$PaymentRequestToJson(PaymentRequest instance) =>
    <String, dynamic>{
      'allocation': ?instance.allocation,
      'changeCurrencies': instance.changeCurrencies,
      'commandId': instance.commandId,
      'deviceTime': instance.deviceTime.toIso8601String(),
      'invoiceIds': instance.invoiceIds,
      'kind': instance.kind,
      'patientId': ?instance.patientId,
      'ratesSeen': instance.ratesSeen,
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
