// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'z_report.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ZReport _$ZReportFromJson(Map<String, dynamic> json) => ZReport(
  approval: json['approval'] == null
      ? null
      : ZReportApproval.fromJson(json['approval'] as Map<String, dynamic>),
  branchName: json['branchName'] as String,
  cashierName: json['cashierName'] as String?,
  clinicName: json['clinicName'] as String,
  closedAt: json['closedAt'] == null
      ? null
      : DateTime.parse(json['closedAt'] as String),
  countedAt: DateTime.parse(json['countedAt'] as String),
  nonCash: Money.fromJson(json['nonCash'] as Map<String, dynamic>),
  openedAt: DateTime.parse(json['openedAt'] as String),
  perCurrency: (json['perCurrency'] as List<dynamic>)
      .map((e) => ZReportCurrency.fromJson(e as Map<String, dynamic>))
      .toList(),
  ratesFooter: (json['ratesFooter'] as List<dynamic>)
      .map((e) => RatesFooterItem.fromJson(e as Map<String, dynamic>))
      .toList(),
  receiptCount: (json['receiptCount'] as num).toInt(),
  roundingTotal: Money.fromJson(json['roundingTotal'] as Map<String, dynamic>),
  sessionId: json['sessionId'] as String,
  state: $enumDecode(_$SessionStateEnumMap, json['state']),
  timeZone: json['timeZone'] as String,
  width: $enumDecode(_$ZReportWidthEnumMap, json['width']),
);

Map<String, dynamic> _$ZReportToJson(ZReport instance) => <String, dynamic>{
  'approval': instance.approval,
  'branchName': instance.branchName,
  'cashierName': instance.cashierName,
  'clinicName': instance.clinicName,
  'closedAt': instance.closedAt?.toIso8601String(),
  'countedAt': instance.countedAt.toIso8601String(),
  'nonCash': instance.nonCash,
  'openedAt': instance.openedAt.toIso8601String(),
  'perCurrency': instance.perCurrency,
  'ratesFooter': instance.ratesFooter,
  'receiptCount': instance.receiptCount,
  'roundingTotal': instance.roundingTotal,
  'sessionId': instance.sessionId,
  'state': instance.state,
  'timeZone': instance.timeZone,
  'width': instance.width,
};

const _$SessionStateEnumMap = {
  SessionState.open: 'open',
  SessionState.counting: 'counting',
  SessionState.awaitingApproval: 'awaiting_approval',
  SessionState.closed: 'closed',
  SessionState.notClosed: 'not_closed',
};

const _$ZReportWidthEnumMap = {
  ZReportWidth.value80: '80',
  ZReportWidth.a4: 'a4',
};
