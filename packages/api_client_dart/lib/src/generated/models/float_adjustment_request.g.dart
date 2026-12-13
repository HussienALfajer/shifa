// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'float_adjustment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FloatAdjustmentRequest _$FloatAdjustmentRequestFromJson(
  Map<String, dynamic> json,
) => FloatAdjustmentRequest(
  amount: json['amount'] as SignedAmountMinor,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  note: json['note'] as String,
);

Map<String, dynamic> _$FloatAdjustmentRequestToJson(
  FloatAdjustmentRequest instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'currency': instance.currency,
  'note': instance.note,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
