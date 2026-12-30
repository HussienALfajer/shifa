// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'end_review_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EndReviewRequest _$EndReviewRequestFromJson(Map<String, dynamic> json) =>
    EndReviewRequest(
      commandId: json['commandId'] as String,
      how: $enumDecode(_$ReviewActionEnumMap, json['how']),
      currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
      excess: json['excess'] as AmountMinor?,
      excessAs: $enumDecodeNullable(_$ExcessAsEnumMap, json['excessAs']),
      price: json['price'] as AmountMinor?,
      reason: json['reason'] as String?,
      serviceId: json['serviceId'] as String?,
      units: (json['units'] as num?)?.toInt(),
    );

Map<String, dynamic> _$EndReviewRequestToJson(EndReviewRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'currency': ?instance.currency,
      'excess': ?instance.excess,
      'excessAs': ?instance.excessAs,
      'how': instance.how,
      'price': ?instance.price,
      'reason': ?instance.reason,
      'serviceId': ?instance.serviceId,
      'units': ?instance.units,
    };

const _$ReviewActionEnumMap = {
  ReviewAction.charge: 'charge',
  ReviewAction.reduce: 'reduce',
  ReviewAction.leave: 'leave',
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$ExcessAsEnumMap = {
  ExcessAs.refund: 'refund',
  ExcessAs.credit: 'credit',
};
