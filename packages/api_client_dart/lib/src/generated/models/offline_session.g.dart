// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineSession _$OfflineSessionFromJson(Map<String, dynamic> json) =>
    OfflineSession(
      branchDay: json['branchDay'] as String,
      branchId: json['branchId'] as String,
      currencies: (json['currencies'] as List<dynamic>)
          .map((e) => $enumDecode(_$BillingCurrencyEnumMap, e))
          .toList(),
      id: json['id'] as String,
      openedAt: DateTime.parse(json['openedAt'] as String),
      state: $enumDecode(_$SessionStateEnumMap, json['state']),
    );

Map<String, dynamic> _$OfflineSessionToJson(OfflineSession instance) =>
    <String, dynamic>{
      'branchDay': instance.branchDay,
      'branchId': instance.branchId,
      'currencies': instance.currencies,
      'id': instance.id,
      'openedAt': instance.openedAt.toIso8601String(),
      'state': instance.state,
    };

const _$BillingCurrencyEnumMap = {
  BillingCurrency.syp: 'SYP',
  BillingCurrency.valueTry: 'TRY',
  BillingCurrency.usd: 'USD',
};

const _$SessionStateEnumMap = {
  SessionState.open: 'open',
  SessionState.counting: 'counting',
  SessionState.awaitingApproval: 'awaiting_approval',
  SessionState.closed: 'closed',
  SessionState.notClosed: 'not_closed',
};
