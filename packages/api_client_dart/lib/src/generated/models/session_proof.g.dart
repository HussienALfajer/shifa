// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_proof.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionProof _$SessionProofFromJson(Map<String, dynamic> json) => SessionProof(
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
);

Map<String, dynamic> _$SessionProofToJson(SessionProof instance) =>
    <String, dynamic>{
      'expiresAt': instance.expiresAt.toIso8601String(),
      'state': instance.state,
    };

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
