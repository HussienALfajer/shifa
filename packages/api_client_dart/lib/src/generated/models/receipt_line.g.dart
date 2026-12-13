// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptLine _$ReceiptLineFromJson(Map<String, dynamic> json) => ReceiptLine(
  amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
  baseEquivalent: Money.fromJson(
    json['baseEquivalent'] as Map<String, dynamic>,
  ),
  credit: json['credit'] as bool,
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  direction: $enumDecode(_$ReceiptLineDirectionEnumMap, json['direction']),
  how: $enumDecodeNullable(_$ChangeHowEnumMap, json['how']),
  invoiceEquivalent: Money.fromJson(
    json['invoiceEquivalent'] as Map<String, dynamic>,
  ),
  nonCash: json['nonCash'] as bool,
  override: json['override'] == null
      ? null
      : RateOverride.fromJson(json['override'] as Map<String, dynamic>),
  rate: json['rate'] as String,
  rateId: json['rateId'] as String?,
  rateKind: $enumDecode(_$RateKindEnumMap, json['rateKind']),
  reference: json['reference'] as String?,
);

Map<String, dynamic> _$ReceiptLineToJson(ReceiptLine instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'baseEquivalent': instance.baseEquivalent,
      'credit': instance.credit,
      'currency': instance.currency,
      'direction': instance.direction,
      'how': instance.how,
      'invoiceEquivalent': instance.invoiceEquivalent,
      'nonCash': instance.nonCash,
      'override': instance.override,
      'rate': instance.rate,
      'rateId': instance.rateId,
      'rateKind': instance.rateKind,
      'reference': instance.reference,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$ReceiptLineDirectionEnumMap = {
  ReceiptLineDirection.valueIn: 'in',
  ReceiptLineDirection.out: 'out',
};

const _$ChangeHowEnumMap = {
  ChangeHow.wholeUnits: 'whole_units',
  ChangeHow.nearestUnit: 'nearest_unit',
};

const _$RateKindEnumMap = {RateKind.receive: 'receive', RateKind.give: 'give'};
