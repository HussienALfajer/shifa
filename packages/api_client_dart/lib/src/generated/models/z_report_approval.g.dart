// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'z_report_approval.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ZReportApproval _$ZReportApprovalFromJson(Map<String, dynamic> json) =>
    ZReportApproval(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
      currencies: (json['currencies'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      note: json['note'] as String,
    );

Map<String, dynamic> _$ZReportApprovalToJson(ZReportApproval instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'byName': instance.byName,
      'currencies': instance.currencies,
      'note': instance.note,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};
