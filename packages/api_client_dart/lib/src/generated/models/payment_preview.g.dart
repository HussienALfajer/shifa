// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payment_preview.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaymentPreview _$PaymentPreviewFromJson(Map<String, dynamic> json) =>
    PaymentPreview(
      allocations: (json['allocations'] as List<dynamic>)
          .map((e) => ReceiptAllocation.fromJson(e as Map<String, dynamic>))
          .toList(),
      applied: Money.fromJson(json['applied'] as Map<String, dynamic>),
      currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
      drawerShort: (json['drawerShort'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      due: Money.fromJson(json['due'] as Map<String, dynamic>),
      lines: (json['lines'] as List<dynamic>)
          .map((e) => ReceiptLine.fromJson(e as Map<String, dynamic>))
          .toList(),
      patientCredit: Money.fromJson(
        json['patientCredit'] as Map<String, dynamic>,
      ),
      ratesSeen: (json['ratesSeen'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      remainder: Money.fromJson(json['remainder'] as Map<String, dynamic>),
      remainderIn: (json['remainderIn'] as List<dynamic>)
          .map((e) => Money.fromJson(e as Map<String, dynamic>))
          .toList(),
      rounding: json['rounding'] == null
          ? null
          : Money.fromJson(json['rounding'] as Map<String, dynamic>),
      toCredit: json['toCredit'] == null
          ? null
          : Money.fromJson(json['toCredit'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$PaymentPreviewToJson(PaymentPreview instance) =>
    <String, dynamic>{
      'allocations': instance.allocations,
      'applied': instance.applied,
      'currency': instance.currency,
      'drawerShort': instance.drawerShort,
      'due': instance.due,
      'lines': instance.lines,
      'patientCredit': instance.patientCredit,
      'ratesSeen': instance.ratesSeen,
      'remainder': instance.remainder,
      'remainderIn': instance.remainderIn,
      'rounding': instance.rounding,
      'toCredit': instance.toCredit,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
