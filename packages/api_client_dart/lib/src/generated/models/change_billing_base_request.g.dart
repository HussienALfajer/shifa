// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'change_billing_base_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ChangeBillingBaseRequest _$ChangeBillingBaseRequestFromJson(
  Map<String, dynamic> json,
) => ChangeBillingBaseRequest(
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  expectVersion: (json['expectVersion'] as num).toInt(),
  reason: json['reason'] as String,
);

Map<String, dynamic> _$ChangeBillingBaseRequestToJson(
  ChangeBillingBaseRequest instance,
) => <String, dynamic>{
  'currency': instance.currency,
  'expectVersion': instance.expectVersion,
  'reason': instance.reason,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
