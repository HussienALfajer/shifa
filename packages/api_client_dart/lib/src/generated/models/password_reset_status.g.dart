// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'password_reset_status.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PasswordResetStatus _$PasswordResetStatusFromJson(Map<String, dynamic> json) =>
    PasswordResetStatus(
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      result: $enumDecodeNullable(_$PasswordResetResultEnumMap, json['result']),
      state: $enumDecode(_$PhoneProofStateEnumMap, json['state']),
    );

Map<String, dynamic> _$PasswordResetStatusToJson(
  PasswordResetStatus instance,
) => <String, dynamic>{
  'expiresAt': instance.expiresAt.toIso8601String(),
  'result': instance.result,
  'state': instance.state,
};

const _$PasswordResetResultEnumMap = {
  PasswordResetResult.canSet: 'can_set',
  PasswordResetResult.notHere: 'not_here',
};

const _$PhoneProofStateEnumMap = {
  PhoneProofState.waiting: 'waiting',
  PhoneProofState.hiddenNumber: 'hidden_number',
  PhoneProofState.wrongSender: 'wrong_sender',
  PhoneProofState.expired: 'expired',
  PhoneProofState.verified: 'verified',
};
