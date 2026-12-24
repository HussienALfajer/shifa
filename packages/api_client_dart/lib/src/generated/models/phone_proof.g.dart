// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'phone_proof.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PhoneProof _$PhoneProofFromJson(Map<String, dynamic> json) => PhoneProof(
  code: json['code'] as String?,
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  id: json['id'] as String,
  phrase: json['phrase'] as String,
  platformPhone: json['platformPhone'] as String,
  state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
);

Map<String, dynamic> _$PhoneProofToJson(PhoneProof instance) =>
    <String, dynamic>{
      'code': instance.code,
      'expiresAt': instance.expiresAt.toIso8601String(),
      'id': instance.id,
      'phrase': instance.phrase,
      'platformPhone': instance.platformPhone,
      'state': instance.state,
    };

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
