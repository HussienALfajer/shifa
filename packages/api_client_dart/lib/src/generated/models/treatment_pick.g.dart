// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'treatment_pick.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TreatmentPick _$TreatmentPickFromJson(Map<String, dynamic> json) =>
    TreatmentPick(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      price: json['price'] as PriceMinor?,
      readyKey: json['readyKey'] as String,
    );

Map<String, dynamic> _$TreatmentPickToJson(TreatmentPick instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'price': instance.price,
      'readyKey': instance.readyKey,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
