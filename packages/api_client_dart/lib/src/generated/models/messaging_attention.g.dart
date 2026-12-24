// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'messaging_attention.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessagingAttention _$MessagingAttentionFromJson(Map<String, dynamic> json) =>
    MessagingAttention(
      clinicId: json['clinicId'] as String,
      name: json['name'] as String,
      since: DateTime.parse(json['since'] as String),
      state: $enumDecode(_$MessagingAttentionStateEnumMap, json['state']),
    );

Map<String, dynamic> _$MessagingAttentionToJson(MessagingAttention instance) =>
    <String, dynamic>{
      'clinicId': instance.clinicId,
      'name': instance.name,
      'since': instance.since.toIso8601String(),
      'state': instance.state,
    };

const _$MessagingAttentionStateEnumMap = {
  MessagingAttentionState.paused: 'paused',
  MessagingAttentionState.awaitingResume: 'awaiting_resume',
  MessagingAttentionState.unlinkedByPhone: 'unlinked_by_phone',
  MessagingAttentionState.gatewayDown: 'gateway_down',
  MessagingAttentionState.unseen: 'unseen',
};
