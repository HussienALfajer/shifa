// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_recovery_read.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountRecoveryRead _$AccountRecoveryReadFromJson(Map<String, dynamic> json) =>
    AccountRecoveryRead(
      expiresAt: DateTime.parse(json['expiresAt'] as String),
      opensAt: json['opensAt'] == null
          ? null
          : DateTime.parse(json['opensAt'] as String),
      state: $enumDecode(_$AccountRecoveryStateEnumMap, json['state']),
      token: json['token'] as String?,
    );

Map<String, dynamic> _$AccountRecoveryReadToJson(
  AccountRecoveryRead instance,
) => <String, dynamic>{
  'expiresAt': instance.expiresAt.toIso8601String(),
  'opensAt': instance.opensAt?.toIso8601String(),
  'state': instance.state,
  'token': instance.token,
};

const _$AccountRecoveryStateEnumMap = {
  AccountRecoveryState.waiting: 'waiting',
  AccountRecoveryState.expired: 'expired',
  AccountRecoveryState.stopped: 'stopped',
  AccountRecoveryState.done: 'done',
};
