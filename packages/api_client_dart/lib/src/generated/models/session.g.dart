// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Session _$SessionFromJson(Map<String, dynamic> json) => Session(
  approval: json['approval'] == null
      ? null
      : SessionApproval.fromJson(json['approval'] as Map<String, dynamic>),
  branchDay: json['branchDay'] as String,
  branchId: json['branchId'] as String,
  closedAt: json['closedAt'] == null
      ? null
      : DateTime.parse(json['closedAt'] as String),
  countedAt: json['countedAt'] == null
      ? null
      : DateTime.parse(json['countedAt'] as String),
  deviceLabel: json['deviceLabel'] as String?,
  id: json['id'] as String,
  member: SessionMember.fromJson(json['member'] as Map<String, dynamic>),
  openedAt: DateTime.parse(json['openedAt'] as String),
  perCurrency: (json['perCurrency'] as List<dynamic>)
      .map((e) => SessionCurrency.fromJson(e as Map<String, dynamic>))
      .toList(),
  receiptCount: (json['receiptCount'] as num).toInt(),
  remindedAt: json['remindedAt'] == null
      ? null
      : DateTime.parse(json['remindedAt'] as String),
  roundingTotal: Money.fromJson(json['roundingTotal'] as Map<String, dynamic>),
  state: $enumDecode(_$SessionStateEnumMap, json['state']),
  version: (json['version'] as num).toInt(),
  nonCash: json['nonCash'] == null
      ? null
      : Money.fromJson(json['nonCash'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SessionToJson(Session instance) => <String, dynamic>{
  'approval': instance.approval,
  'branchDay': instance.branchDay,
  'branchId': instance.branchId,
  'closedAt': instance.closedAt?.toIso8601String(),
  'countedAt': instance.countedAt?.toIso8601String(),
  'deviceLabel': instance.deviceLabel,
  'id': instance.id,
  'member': instance.member,
  'nonCash': ?instance.nonCash,
  'openedAt': instance.openedAt.toIso8601String(),
  'perCurrency': instance.perCurrency,
  'receiptCount': instance.receiptCount,
  'remindedAt': instance.remindedAt?.toIso8601String(),
  'roundingTotal': instance.roundingTotal,
  'state': instance.state,
  'version': instance.version,
};

const _$SessionStateEnumMap = {
  SessionState.open: 'open',
  SessionState.counting: 'counting',
  SessionState.awaitingApproval: 'awaiting_approval',
  SessionState.closed: 'closed',
  SessionState.notClosed: 'not_closed',
};
