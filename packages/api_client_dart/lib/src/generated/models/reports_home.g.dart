// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reports_home.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportsHome _$ReportsHomeFromJson(Map<String, dynamic> json) => ReportsHome(
  attention: (json['attention'] as List<dynamic>)
      .map((e) => ReportAttention.fromJson(e as Map<String, dynamic>))
      .toList(),
  cards: (json['cards'] as List<dynamic>)
      .map((e) => ReportCard.fromJson(e as Map<String, dynamic>))
      .toList(),
  currency: $enumDecode(_$BillingCurrencyEnumMap, json['currency']),
  generatedAt: DateTime.parse(json['generatedAt'] as String),
  month: json['month'] as String,
  statements: json['statements'] == null
      ? null
      : ReportsHomeStatements.fromJson(
          json['statements'] as Map<String, dynamic>,
        ),
  timeZone: json['timeZone'] as String,
);

Map<String, dynamic> _$ReportsHomeToJson(ReportsHome instance) =>
    <String, dynamic>{
      'attention': instance.attention,
      'cards': instance.cards,
      'currency': instance.currency,
      'generatedAt': instance.generatedAt.toIso8601String(),
      'month': instance.month,
      'statements': instance.statements,
      'timeZone': instance.timeZone,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
