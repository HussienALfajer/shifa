// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'receipt_print_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReceiptPrintLine _$ReceiptPrintLineFromJson(Map<String, dynamic> json) =>
    ReceiptPrintLine(
      amount: Money.fromJson(json['amount'] as Map<String, dynamic>),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      invoiceEquivalent: Money.fromJson(
        json['invoiceEquivalent'] as Map<String, dynamic>,
      ),
      nonCash: json['nonCash'] as bool,
      rate: json['rate'] as String,
      rateKind: $enumDecode(_$RateKindEnumMap, json['rateKind']),
      reference: json['reference'] as String?,
    );

Map<String, dynamic> _$ReceiptPrintLineToJson(ReceiptPrintLine instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'currency': instance.currency,
      'invoiceEquivalent': instance.invoiceEquivalent,
      'nonCash': instance.nonCash,
      'rate': instance.rate,
      'rateKind': instance.rateKind,
      'reference': instance.reference,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$RateKindEnumMap = {RateKind.receive: 'receive', RateKind.give: 'give'};
