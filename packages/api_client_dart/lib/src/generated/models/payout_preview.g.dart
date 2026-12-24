// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payout_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayoutPreview _$PayoutPreviewFromJson(Map<String, dynamic> json) =>
    PayoutPreview(
      baseEquivalent: Money.fromJson(
        json['baseEquivalent'] as Map<String, dynamic>,
      ),
      closes: json['closes'] as bool,
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      drawerHolds: json['drawerHolds'] == null
          ? null
          : Money.fromJson(json['drawerHolds'] as Map<String, dynamic>),
      fraction: Money.fromJson(json['fraction'] as Map<String, dynamic>),
      rate: json['rate'] as String,
      rateId: json['rateId'] as String?,
      rounded: Money.fromJson(json['rounded'] as Map<String, dynamic>),
      source: $enumDecode(_$PayoutSourceEnumMap, json['source']),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$PayoutPreviewToJson(PayoutPreview instance) =>
    <String, dynamic>{
      'baseEquivalent': instance.baseEquivalent,
      'closes': instance.closes,
      'currency': instance.currency,
      'drawerHolds': instance.drawerHolds,
      'fraction': instance.fraction,
      'rate': instance.rate,
      'rateId': instance.rateId,
      'rounded': instance.rounded,
      'source': instance.source,
      'version': instance.version,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$PayoutSourceEnumMap = {
  PayoutSource.drawer: 'drawer',
  PayoutSource.outside: 'outside',
};
