// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'float_adjustment_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FloatAdjustmentRequest _$FloatAdjustmentRequestFromJson(
  Map<String, dynamic> json,
) => FloatAdjustmentRequest(
  amount: json['amount'] as SignedAmountMinor,
  commandId: json['commandId'] as String,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  deviceTime: DateTime.parse(json['deviceTime'] as String),
  note: json['note'] as String,
);

Map<String, dynamic> _$FloatAdjustmentRequestToJson(
  FloatAdjustmentRequest instance,
) => <String, dynamic>{
  'amount': instance.amount,
  'commandId': instance.commandId,
  'currency': instance.currency,
  'deviceTime': instance.deviceTime.toIso8601String(),
  'note': instance.note,
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
