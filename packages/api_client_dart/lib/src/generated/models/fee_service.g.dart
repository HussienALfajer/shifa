// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'fee_service.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FeeService _$FeeServiceFromJson(Map<String, dynamic> json) => FeeService(
  amount: json['amount'] as MinorUnits,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  id: json['id'] as String,
  name: json['name'] as String,
);

Map<String, dynamic> _$FeeServiceToJson(FeeService instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'currency': instance.currency,
      'id': instance.id,
      'name': instance.name,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
