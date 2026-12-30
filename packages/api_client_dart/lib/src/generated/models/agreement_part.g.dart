// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'agreement_part.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AgreementPart _$AgreementPartFromJson(Map<String, dynamic> json) =>
    AgreementPart(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      downPayment: json['downPayment'] as AmountMinor,
      installments: (json['installments'] as List<dynamic>)
          .map((e) => PlanInstallmentInput.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$AgreementPartToJson(AgreementPart instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'downPayment': instance.downPayment,
      'installments': instance.installments,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
