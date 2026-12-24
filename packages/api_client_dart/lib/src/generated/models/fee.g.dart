// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'fee.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Fee _$FeeFromJson(Map<String, dynamic> json) => Fee(
  kind: $enumDecode(_$FeeKindEnumMap, json['kind']),
  amount: json['amount'] as MinorUnits?,
  currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
  name: json['name'] as String?,
);

Map<String, dynamic> _$FeeToJson(Fee instance) => <String, dynamic>{
  'amount': ?instance.amount,
  'currency': ?instance.currency,
  'kind': instance.kind,
  'name': ?instance.name,
};

const _$FeeKindEnumMap = {
  FeeKind.service: 'service',
  FeeKind.atClinic: 'at_clinic',
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
