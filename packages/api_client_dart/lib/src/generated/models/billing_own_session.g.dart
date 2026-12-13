// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'billing_own_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BillingOwnSession _$BillingOwnSessionFromJson(Map<String, dynamic> json) =>
    BillingOwnSession(
      id: json['id'] as String,
      state: $enumDecode(_$BillingOwnSessionStateEnumMap, json['state']),
    );

Map<String, dynamic> _$BillingOwnSessionToJson(BillingOwnSession instance) =>
    <String, dynamic>{'id': instance.id, 'state': instance.state};

const _$BillingOwnSessionStateEnumMap = {
  BillingOwnSessionState.open: 'open',
  BillingOwnSessionState.counting: 'counting',
  BillingOwnSessionState.awaitingApproval: 'awaiting_approval',
  BillingOwnSessionState.notClosed: 'not_closed',
};
