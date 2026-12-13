// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refund_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefundPreview _$RefundPreviewFromJson(Map<String, dynamic> json) =>
    RefundPreview(
      cap: RefundCap.fromJson(json['cap'] as Map<String, dynamic>),
      drawerShort: (json['drawerShort'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      lines: (json['lines'] as List<dynamic>)
          .map((e) => ReceiptLine.fromJson(e as Map<String, dynamic>))
          .toList(),
      sypOffer: json['sypOffer'] == null
          ? null
          : Money.fromJson(json['sypOffer'] as Map<String, dynamic>),
      to: $enumDecode(_$RefundToEnumMap, json['to']),
      toCredit: json['toCredit'] == null
          ? null
          : Money.fromJson(json['toCredit'] as Map<String, dynamic>),
      total: Money.fromJson(json['total'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$RefundPreviewToJson(RefundPreview instance) =>
    <String, dynamic>{
      'cap': instance.cap,
      'drawerShort': instance.drawerShort,
      'lines': instance.lines,
      'sypOffer': instance.sypOffer,
      'to': instance.to,
      'toCredit': instance.toCredit,
      'total': instance.total,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$RefundToEnumMap = {RefundTo.cash: 'cash', RefundTo.credit: 'credit'};
