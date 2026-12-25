// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'deletion_proof.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeletionProof _$DeletionProofFromJson(Map<String, dynamic> json) =>
    DeletionProof(
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
    );

Map<String, dynamic> _$DeletionProofToJson(DeletionProof instance) =>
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
