// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_query.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportQuery _$ReportQueryFromJson(Map<String, dynamic> json) => ReportQuery(
  basis: $enumDecodeNullable(_$InstallmentBasisEnumMap, json['basis']),
  branchIds: json['branchIds'] as ReportIdList?,
  currency: $enumDecodeNullable(_$BillingCurrencyEnumMap, json['currency']),
  from: json['from'] as String?,
  groupBy: $enumDecodeNullable(_$ReportGroupByEnumMap, json['groupBy']),
  memberIds: json['memberIds'] as ReportIdList?,
  period: $enumDecodeNullable(_$ReportPeriodEnumMap, json['period']),
  to: json['to'] as String?,
);

Map<String, dynamic> _$ReportQueryToJson(ReportQuery instance) =>
    <String, dynamic>{
      'basis': ?instance.basis,
      'branchIds': ?instance.branchIds,
      'currency': ?instance.currency,
      'from': ?instance.from,
      'groupBy': ?instance.groupBy,
      'memberIds': ?instance.memberIds,
      'period': ?instance.period,
      'to': ?instance.to,
    };

const _$InstallmentBasisEnumMap = {
  InstallmentBasis.due: 'due',
  InstallmentBasis.overdue: 'overdue',
};

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$ReportGroupByEnumMap = {
  ReportGroupBy.doctor: 'doctor',
  ReportGroupBy.branch: 'branch',
  ReportGroupBy.service: 'service',
  ReportGroupBy.category: 'category',
  ReportGroupBy.source: 'source',
  ReportGroupBy.day: 'day',
  ReportGroupBy.month: 'month',
};

const _$ReportPeriodEnumMap = {
  ReportPeriod.today: 'today',
  ReportPeriod.month: 'month',
  ReportPeriod.lastMonth: 'last_month',
  ReportPeriod.custom: 'custom',
};
