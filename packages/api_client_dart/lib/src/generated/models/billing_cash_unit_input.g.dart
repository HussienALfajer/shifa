// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_cash_unit_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingCashUnitInput _$BillingCashUnitInputFromJson(
  Map<String, dynamic> json,
) => BillingCashUnitInput(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  unit: json['unit'] as String,
);

Map<String, dynamic> _$BillingCashUnitInputToJson(
  BillingCashUnitInput instance,
) => <String, dynamic>{'currency': instance.currency, 'unit': instance.unit};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
