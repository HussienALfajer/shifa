// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'service_price_row.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ServicePriceRow _$ServicePriceRowFromJson(Map<String, dynamic> json) =>
    ServicePriceRow(
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      expectVersion: (json['expectVersion'] as num).toInt(),
      id: json['id'] as String,
      price: json['price'] as PriceMinor,
    );

Map<String, dynamic> _$ServicePriceRowToJson(ServicePriceRow instance) =>
    <String, dynamic>{
      'currency': instance.currency,
      'expectVersion': instance.expectVersion,
      'id': instance.id,
      'price': instance.price,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
