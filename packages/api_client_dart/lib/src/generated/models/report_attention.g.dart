// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_attention.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReportAttention _$ReportAttentionFromJson(Map<String, dynamic> json) =>
    ReportAttention(
      amount: json['amount'] == null
          ? null
          : Money.fromJson(json['amount'] as Map<String, dynamic>),
      count: (json['count'] as num).toInt(),
      key: $enumDecode(_$ReportAttentionKeyEnumMap, json['key']),
      report: $enumDecodeNullable(_$ReportKeyEnumMap, json['report']),
    );

Map<String, dynamic> _$ReportAttentionToJson(ReportAttention instance) =>
    <String, dynamic>{
      'amount': instance.amount,
      'count': instance.count,
      'key': instance.key,
      'report': instance.report,
    };

const _$ReportAttentionKeyEnumMap = {
  ReportAttentionKey.overdue: 'overdue',
  ReportAttentionKey.unapproved: 'unapproved',
  ReportAttentionKey.sessionDifference: 'session_difference',
  ReportAttentionKey.unbooked: 'unbooked',
};

const _$ReportKeyEnumMap = {
  ReportKey.revenue: 'revenue',
  ReportKey.receivables: 'receivables',
  ReportKey.installments: 'installments',
  ReportKey.expenses: 'expenses',
  ReportKey.rounding: 'rounding',
  ReportKey.sessions: 'sessions',
  ReportKey.appointments: 'appointments',
  ReportKey.newPatients: 'new_patients',
  ReportKey.followUps: 'follow_ups',
};
